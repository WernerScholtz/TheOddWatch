# The new maps: what to try

**The new maps are the game now.** A new game starts on the Long dock, and every sector opens on its new map: The coil,
Casting line, Three domes, Corner of Main, Window well, The burrows. Hourglass and Crew quarters (commons) and Broken deck
(xenocrypt) are there to choose on the deck plan. The atrium has a new map as well now, Lantern hill, the finale on the ship.
The original maps are off the deck plan now: on the title, press the O, then the D, then the other D of "Odd". Which map leads is the order of `SPECS` in `src/game/maps/index.ts`.

Every sector you hold (or all of them, with the showcase switch) shows its maps on the deck plan. Straight to one map,
from the console: `__XENOCRYPT.deployToMap('dock')`.

`F` reads the notes that lie about: four or five per map. `M` is the large map.

## Lantern hill: start here

The end of the story on the ship, and by far the largest map: a town on a hill in a lake, under a glass sky. It is a siege in
four acts, and you lose the first three on purpose.

1. **The far shore.** The heart of the ship stands on a wagon in the tram station. Two waves. The second cannot be won: it goes quiet, then all of them come. Hold them off until the wagon has steam, and go with it over the causeway.
2. **The lower town.** The gate is shut, so they come round by the goods yard, the gardens and the quay. When it falls you run up the market steps and open the sluices.
3. **The upper town.** The lake stands in the streets below. Now they walk on the aqueducts, and something in the water has noticed all the noise.
4. **The square on top.** There is nowhere further up. Eight waves in all, three matriarchs in the last one, and then one thing more.

Whatever you built in a part that is given up is paid back in full, so build as if you were going to stay. Losing costs one
wave, not the hill. Straight to it: `__XENOCRYPT.deployToMap('hill')`, and `__XENOCRYPT.sendWave(4)` jumps to a wave.

Not sure about:

- Whether it is clear enough that the shore is meant to be lost, or whether you feel cheated the first time.
- How hard the walk with the wagon is. A person looks round, my bot does not. `STEAM`, `EVERY` and `TOUGH` at the top of `src/game/siege/siege.ts` are the three numbers.
- Whether the thing in the lake is fair. Its shadow lies on the ground for two seconds before it lands. It crushes the hive as gladly as it does you, so you can use it.

## New maps

| Map | Command id | Try this | Not sure about |
|---|---|---|---|
| Long dock (airlock) | `dock` | Give up a bay at a time. Knock things off the crane platform, or into the trench onto the deck of the Puffin. Look up at Mags' container over bay two | It is the longest walk of all first maps: is wave 1 too quiet for a first sector? |
| The coil (cryo) | `nautilus` | The frost door: barricade it and they walk the whole spiral, or leave it open and fight in the short cut. Follow the blue scarf down | Whether closing the door is always the better choice |
| Casting line (smelter) | `switchback` | The two crane bridges: every one you do not barricade saves them minutes. The ladle that stopped in mid-pour. Read the wall over the last run: it says WELCOME HOM, and the E lies on the floor below it | Big aliens that take the long run need over four minutes. The field is never empty, but it is a long wave |
| Three domes (hydroponics) | `clover` | Three different fights: pond, hill, hedge maze. Then hold the stem where they meet | The maze: fun, or in the way? |
| Corner of Main (commons) | `corner` | Two attacks at right angles, and the metro station that opens late | The most triangles of all maps, together with `clover`. Tell me if your laptop gets warm |
| Hourglass (commons) | `hourglass` | Hold the neck, and find the two ducts that go round it | |
| Crew quarters (commons) | `quarters` | The small one, for a short game. Walk past the cabins before you start the wave | Routes are 80 to 95 m, so there is little time |
| Window well (bridge) | `horseshoe` | They see the core across the void and must walk round on two tiers. Look down through the floor, and up at the paper stars | |
| The burrows (xenocrypt) | `nest` | No front line, five holes. Stay close to the core. Between waves go east to the round door, then follow the small wet feet. Look up in the west burrow and in the two dark ones | White halls next to dark burrows is a hard contrast, on purpose |
| Broken deck (xenocrypt) | `islands` | Mag plates, rams and grenades: anything you knock sideways is gone. The whole show street floats in the gaps, and one house still has its lights on: go to the sign that says WAVE HERE. Find the train, and the part of the scenery nobody was paid to paint | Whether throwing them off is too easy |

**The title** no longer shows the old atrium. Behind the menu is the map your saved run stands on, and the street with the parade over it for somebody who starts for the first time.

**Second visits.** Six of them got another round, because they are the ones where you look at one place for a long time:

- **Long dock** is now the day everybody came aboard. Read the board over the stairs, and read it again while a wave runs. The flags across the bays can really be read, with the table on the wall of bay one. Against a wall, further along, stands everything that was too large for the ship, a giraffe among it.
- **The coil**: every ward has a lamp that draws in the air what its people dream. Walk down to the last one. Something large swims over the lake. If you met the giraffe on the dock, look for ward 8.
- **Corner of Main**: look up. The parade of the last Saturday is still there. Shoot at it, it does not mind. Then find out what the cat is looking at.
- **Hourglass**: go to the ice before you start the wave, and listen. Then count the skaters. Then start the wave and look again.
- **Crew quarters** has a railway now. Wait at the start for a moment and look up. Then read the rules on the wall by the galley, and look what is on the grey wagon.
- **Window well** has the whole crossing on the wall across the window, in brass, with a lamp for every year. Find the picture at its end.

## Old maps, furnished anew

`airlock`, `cryo`, `smelter`, `hydroponics`, `commons`, `bridge`, `xenocrypt`, `atrium`. The layouts are nearly the same;
the lava river in the smelter is wider, and Matriarchs now bring company that lasts the whole walk. Worth a look: the
flywheel in the smelter, the egg in the vault, the clockwork sky in the atrium, the ship drawn in light on the bridge.

## The question from the brief: do `nautilus` and `switchback` feel alike?

Both are one long road with short cuts that open and shut. They look nothing alike (a cold spiral you see the middle of,
three terraces over lava), and the short cuts work differently: one door in the coil that you fight at, two bridges on
the casting line that you fight under. On paper they are cousins. If one has to go, retire `switchback`: `nautilus` has the
clearer idea. `retired: true` in its file is all it takes.

## Defaults used

- Breaches may open in later waves. Which ones is written on the posts and on the minimap.
- A Matriarch may walk for minutes, but never alone for more than 15 seconds.
- Bounties per map follow the length of the walk.
- Saves from before keep everything but the traps that no longer have a wall or floor: those are refunded.


# What came after the maps

## Four on the watch

The title screen and the deck plan let you choose who is on shift. Patch is there from the start, the others join as sectors are held (the showcase switch brings all of them). Each has their own gun in slot 1, their own `Q` and `Shift`, their own branch in the upgrade tree and their own talk on every map. [planning/characters.md](../characters.md) has all of it.

- **Mags Rourke** in Duchess, her walking forklift: rivets that nail aliens to the deck, a ram, cheap defenses.
- **Oona Marchetti**, who welds: her torch hurts aliens and mends defenses, and her scrap animals fight.
- **Walks-After**, the hunter who has been following the queens for nine hundred years: a bow, a line to swing from, marks on prey.

Try the hunter on `islands` or `switchback`, and Mags wherever there is a pit.

## Shore leave

A second page next to the deck plan, open once the atrium is held (or with the showcase switch). Three landings where you attack: Crumb rides along in the mop bucket, and the bucket is the core. From the console: `__XENOCRYPT.deployToMap('gullet')`, `'lowtide'`, `'cradle'`. The design is in [planning/shore_leave.md](../shore_leave.md).

**Auntie** is the one to meet: from the third stage of the first landing on, she comes up through the floor with a lamp and an apron, picks up the bucket and carries it home. She turns up again in the very last scene. When the chapter is done, the title screen changes.

All three have a story of their own in the scenery now, and the three belong together. **The Guest** has been eating the post: Earth did answer, every month for eleven years. Follow the letters, and look for what the people of tram number seven did when they got as far as the heart. On **Low Tide** you see where they got off. Walk to the end of the bay, look out over the pier and count to six. In **The Nursery** look at the first drawing on the wall, right by the start, and then at the last one, by the door of her hall.

Not sure about, and only a person can say:

- Whether the camp is ever in danger. With nine upgraded defenses round him the bot never lost Crumb; with five plain ones it lost him all the time. If it feels too safe, raise `hp` in the stage.
- **The call**: every so often the whole hive calls, all nests stand open at once, and a pack comes for the bucket and nothing else. It is a moment to go and burn nests, or to run home. Too often, or too rarely? `call: { first, every }` in a stage.
- Whether walking with the bucket (Low Tide, stage 3) is tense or slow.
- Whether the end works. It is meant to.
- Whether Auntie is a nuisance or the best thing in it. `auntie: { first, every }` in a stage is how often she comes.

## The first step

Look down when a map starts. The floor there has to stay free for building, and it was the barest part of every map. Now something lies in it that somebody took trouble over: the ship's crest, half mopped; a nautilus with a chamber for every ten years of the crossing; a cast plate with everybody's hands in it, and one paw; a chess board for people with time.

## Things to kick

On every map there are now tins, balls, cups, cones, pots, a helmet, a wheel and one rubber duck that are not nailed down. Walk through them, shoot them, or put a charge under them. By a wall near the start of most maps somebody has set up a game: skittles with a bowling ball, a pyramid of tins, or a goal chalked on the wall with a football in front of it. Win one and listen to the radio.

Not sure about: whether they are in the way when you build. They never block a trap and nobody trips over them.

## Bullet holes

Shoot at things. Wood splinters, brick chips, shop windows crack, hedges lose leaves, the hive bleeds, and each sounds like what it is. Before this, most holes on the new walls were invisible because they sat behind the panelling.

## Birds and mice

Maps with a street or a garden have birds: Eddo's racing pigeons, two hundred years later. They go up when a wave starts and come down when it is over, which turns out to be a nice way to notice that it is over. Stand still for six seconds. Mice live under the furniture, other things live under it at the hive's.

Press `P` for the souvenir camera. Everything stops, and you can walk round the scene, choose a film and a paper frame, make Patch smile and save the picture. The maps have a lot in them that nobody sees during a wave, and this is the way to look at it. Hold `T` to let time run on slowly until the alien is where you want it. The file goes to your downloads, and Patch hangs a small print of the last five over his charging nook, on whatever map you play next.

## Odd orders

Next to Endless, on every map you have held, there is a new button: Odd orders. The company's scheduler still prints orders nobody asked for, and each one is the same map under strange rules: the gravity is out for cleaning, the aliens were washed too hot, the floor has been waxed, everything with a plug is switched off. You start on an empty deck and get back what you built. I would start with "Washed too hot" and "Fresh wax". Which one is dull, and what should the tenth be?

## A quilt

There is a new page next to the notes: a quilt with thirty-six squares. On each is a chalk pattern of a patch, and doing what it asks for sews it on: ten skittles, a wave without a single defense, a wave without firing a shot, a pigeon on your head. They stay when you start a new game, and the quilt lies over Patch's cushion in his charging nook with what you have so far. Tell me which ones are too easy, too dull or missing: one is a line of text and a small drawing.

## With a controller

Plug one in and press any button. Everything works with it, from the title to the souvenir camera: left stick walks, right stick looks, `RT` shoots, places and sells, `LT` is the ability, `A` jumps, `B` dashes, `X` uses, `Y` upgrades, left and right on the d-pad go through the defenses, down sells, up opens the upgrades, and **holding** up starts the wave. The prompts change to the buttons of your controller (Xbox, PlayStation or Nintendo) and back when you touch the mouse. Settings, Controls has the whole list and the turning speed.

I had no controller here, only a program that pretends to be one. So whether it turns at the right speed, and whether the crosshair is helped too much or too little over an alien, only you can say.

## For somebody who has never played

A new player gets a list in Patch's handwriting, taped to the left of the screen: five things to do before the first wave, five more after it, ticked off as they are done. You will see it once as well. Settings, Gameplay, "List for newcomers" switches it off or starts it over.

## What the camera saw

On each new map stands a small grey camera on three legs that nobody ordered. Walk up to it and press `F`. I will not say more than that: start with the Long dock, then Corner of Main, and keep Lantern hill for last. After the first one the others are on the map, in grey. If you only want to look, open the console on any map and type `__XENOCRYPT.playRecording()`.

Not sure about: whether one per map is right, and whether you want to walk round in them instead of watching a film.

## How hard it is

This one I cannot judge. My bot has every trap exactly on the path and never loses its core before the atrium, but it does not play like a person. Please tell me on which map you first got nervous, and on which one you were bored. Both are quick to change.

## Something to spend scrap on

This is the one I would like you to see most. On each new map something is broken that Patch has wanted to mend for two hundred years, and near it stands a board with a work order (a small sheet on the map). `F` reads it, `E` pays for it. It gets dark, and then the map is there again with the thing in order: Mags's parlour is back on the floor, the night lights are on for all the sleepers, it rains in the domes, Main Street has its picture house, there are candles on the long table. The change stays, and each gives everybody a small advantage.

When all ten are done there is one more order, by the lake at the foot of Lantern hill. Do that one at the very end.

To look at them without paying: open the console and type `__XENOCRYPT.setMended('all')`, then deploy to any map from the deck plan.

Not sure about: the prices, and whether one per map is enough or you now want five.
