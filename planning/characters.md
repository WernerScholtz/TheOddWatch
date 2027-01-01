# Who is on shift

Patch does not have to do this alone any more. Three others can take the watch. Each looks, moves, fights and talks differently, and each has a story of their own that runs through all eight sectors. The world they live in is in [map_revamp/world_bible.md](map_revamp/world_bible.md).

A watch is a crew's shift on duty, and this crew is not the one on the roster.

## Rules for all of them

- One person is on shift at a time. The shift is chosen on the deck plan ("On shift") and holds until the next choice there; it is saved with the run. A shift cannot change in the middle of a wave.
- Everybody uses the same scrap, defenses, sectors and upgrades. What differs: the first weapon, the ability on `Q`, the dash, health, speed, one thing they are simply better at, and four personal upgrades.
- Weapons 2 to 6 are the ship's and fit everybody.
- When somebody else is on shift, Patch stays at the core with a radio and a mop. He is still in the story, he only does not shoot.
- They join by holding a sector for the first time. The "all sectors" switch opens all of them.

| | Patch | Mags Rourke and Duchess | Oona Marchetti | Walks-After |
|---|---|---|---|---|
| Joins | from the start | after the Cargo Airlock | after the Magma Smelter | after Hydroponics |
| Is | the janitor | dock boss of the First Watch, in her walking forklift | chief engineer of the First Watch | a hunter who came on the outside of the hull |
| Plays | all-rounder | heavy: shoves, slams, stands in the doorway | builder: helpers, repairs, hotter guns | light and fast: pulls, pins, hangs from the ceiling |
| Health, speed | 150, 100% | 260, 82% | 130, 100% | 105, 116% |
| Slot 1 | Pulse Pistol | **Rivet Driver**: belt-fed, shoves, five hits rivet an alien to the spot | **Arc Welder**: short beam; hurts aliens, mends barricades, tunes sentries | **Thornbow**: hold to draw; a full draw goes through everything and pins the small ones |
| `Q` | Blast grenade | **Both forks down**: slams the deck, throws everything near into the air | **Scrapling**: a wind-up animal of scrap that runs at aliens and holds them up, up to three | **Harpoon**: pulls small aliens in, pulls the hunter to big ones, walls and beams |
| `Shift` | Dash | **Ram**: longer, tosses whatever is in the way ahead | Dash | **Step**: two in a row, through aliens |
| Better at | double jump (once it is bought), grenades | barricades cost a third less and hold half as much again; claws do not shove her | sentries near her reload themselves without a pause; upgrades cost 15% less | what the hunter hits is marked: seen through walls, and defenses hurt it a quarter more |

## Mags Rourke, and Duchess

**Looks.** Duchess is forklift number 7. For two hundred springs Patch has serviced her, and because the wheels wore out in year 90 he gave her legs. Now she is a walking loader, 2.6 m tall: a yellow and cream cab frame, two heavy hydraulic legs, two fork arms, a rear-view mirror with a paper rocket on a string, a brass name plate, a bowling trophy bolted on as a bonnet figure, a flashing amber lamp. Mags sits in the open cage: broad, dark overalls, dock boss's mustard gloves, red headscarf, round goggles and a dust mask with a grin drawn on it. No bare face to get wrong.

**Story.** In year 3 somebody took Duchess for a joyride, so Mags fitted a theft alarm that rings her, wherever she is. The hull tears, a hook catches the forklift, and the alarm wakes a woman in a pod who was promised 128 more years. She is furious, then she sees the dock. She learns that Patch laid the table every year. She wants to go back to sleep once this is done; by the Bridge she has understood that a pod that was opened once cannot be closed again. She does not say so on the radio. Patch knows. In the Atrium she puts her name back on the shift board, by herself, in chalk.

**Voice.** Loud, warm, no patience. Talks to Duchess more than to people. Bowling words.

## Oona Marchetti

**Looks.** Wiry, 1.7 m, quilted silver-grey thermal suit with burnt cuffs, big orange gauntlets, tool harness, a welding mask with a smile that Pim painted on it, white hair in a knot behind the strap. On her back a gas bottle and a rack with three folded scraplings.

**Story.** Solaris wakes her on purpose. She is not allowed to; she says "I am allowed one mistake every hundred years, and I had saved two." The core is coming loose from its mounts and nobody else knows the sound it should make. Oona finds every little animal she ever welded, and finds that Patch dusted them. "They were always supposed to walk. I ran out of year." Then she comes to the weld in the Smelter that is neater than her own, and follows it down to the deck that is not on the plan. She knows the hand. It is Alban Crane's, and he had asked her to teach him.

**Voice.** Dry, exact, counts things. Kind to machines, wary of people.

## Walks-After

**Looks.** Not human, not hive. 2.1 m, thin, legs like a deer that learned to climb. A long mask of white bone with four narrow amber eyes, two swept horns, a cloak of overlapping hive scales in dull violet and black: trophies. Slender arms, three fingers. On the chest a paper badge on a safety pin, in block capitals: `VISITOR`. Patch put it there and the hunter has not taken it off, because one does not refuse a gift.

**Story.** Walks-After has followed one queen for nine hundred years, holding on to the outside of whatever the hive holds on to. Solaris translates, badly. The lullaby is the reason: it is an old hunting song. The hunter's people sang it to call queens into traps. Whoever sold the egg to the company sold them the song with it, and somebody gave it to a ship to sing to children. The hunter came to kill the egg and to silence the singer. Then the hunter finds that the singer has forty thousand young ("everyone who sleeps is young") and stays to guard the nest instead. The hunt is not over; it goes to where the queens come from. That is the way into the next chapter.

**Voice.** Few words, literal. Solaris adds what she is not sure about. "It says: I am sorry for your ceiling. Or: your ceiling is delicious."

## Patch

His own four upgrades make the janitor more of a janitor: a grenade that leaves soap, a second grenade, a longer dash, a mop bucket of health.

## Personal upgrades

Four each, in a fourth branch of the tree, "Personal". Only the ones of whoever is on shift are shown; bought ranks stay bought.

- **Patch**: Second pocket (two grenades), Soap (the blast leaves a slippery patch), Well oiled (dash comes back faster), Two hundred years of practice (health and mending).
- **Mags**: Hotter rivets (damage, riveting takes four hits), Full throttle (ram longer and harder), Union rules (barricades mend themselves near her), Strike (slam wider, and pins scattered count double).
- **Oona**: More teeth (scrapling damage), Third shift (they last longer and one more fits), Good solder (welder range, tuning lasts longer), Parting gift (scraplings blow up when they are done).
- **Walks-After**: Dry sinew (draws faster), Long line (harpoon comes back sooner and reaches further), Old scent (marks last longer, defenses hurt marked aliens more), Third step (one more step).

## How it is built

- `src/game/characters/roster.ts` holds the facts above, every number (`heroStats`) and the personal upgrades. Nothing in the engine asks "is this Mags", it asks for a value in the roster.
- `src/game/characters/shift.ts` has what `Q`, `Shift` and slot 1 do for whoever is on shift, `scraplings.ts` the little animals, `src/entities/characters/abilityFx.ts` what all of it looks like.
- `src/game/characters/lines.ts` is everything they say: a word on arrival in each sector, a talk in the fourth wave of each sector, what is said when somebody takes the shift or goes down.
- `src/entities/characters/walker.ts` makes any two-legged body walk with the same planted boots as Patch: a leg is described by its lengths (`LegSpec`) and its size. `tailor.ts` sews skinned bodies, `gunner.ts` is everything above the hips, `acts.ts` what the free hand does.
- One file per body in `src/entities/characters/`. Each returns a `PlayerVisualRig`, the same thing Patch returns.
- Their pictures (the group on the "Watch" page, faces on the radio) are photographs of the real bodies, taken by `photographCrew` in `src/graphics/iconStudio.ts` when somebody first needs one.

## Looking at them and testing

- `node tools/characters/sheet.mjs OUT.png mags "40,1.5,5,1.3,slam.5,rivet"` photographs a body on the bench in any pose (dev server on port 5190).
- `__XENOCRYPT.setCharacter('hunter')` changes the shift in a running game.
- `tools/play/crew_check.js` lets all four run wild in a wave and reports errors, lost bodies, and the damage each move did. With their own guns and a crosshair that is usually on something they are meant to be close: Patch 5 to 8 thousand in two minutes, Mags 7, the hunter 6 (more against a queue, the arrows go through), Oona 9 to 10, because she has to stand within eleven metres for it.
