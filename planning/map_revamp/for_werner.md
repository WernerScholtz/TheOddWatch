# The new maps: what to try

Every sector you hold (or all of them, with the showcase switch) shows its maps on the deck plan. Straight to one map,
from the console: `__XENOCRYPT.deployToMap('dock')`. The old eight maps are still the default ones.

`F` reads the notes that lie about: four or five per map. `M` is the large map.

## New maps

| Map | Command id | Try this | Not sure about |
|---|---|---|---|
| Long dock (airlock) | `dock` | Give up a bay at a time. Knock things off the crane platform. Look up at Mags' container over bay two | It is the longest walk of all first maps: is wave 1 too quiet for a first sector? |
| The coil (cryo) | `nautilus` | The frost door: barricade it and they walk the whole spiral, or leave it open and fight in the short cut. Follow the blue scarf down | Whether closing the door is always the better choice |
| Casting line (smelter) | `switchback` | The two crane bridges: every one you do not barricade saves them minutes. The ladle that stopped in mid-pour | Big aliens that take the long run need over four minutes. The field is never empty, but it is a long wave |
| Three domes (hydroponics) | `clover` | Three different fights: pond, hill, hedge maze. Then hold the stem where they meet | The maze: fun, or in the way? |
| Corner of Main (commons) | `corner` | Two attacks at right angles, and the metro station that opens late | The most triangles of all maps, together with `clover`. Tell me if your laptop gets warm |
| Hourglass (commons) | `hourglass` | Hold the neck, and find the two ducts that go round it | |
| Crew quarters (commons) | `quarters` | The small one, for a short game. Walk past the cabins before you start the wave | Routes are 80 to 95 m, so there is little time |
| Window well (bridge) | `horseshoe` | They see the core across the void and must walk round on two tiers. Look down through the floor, and up at the paper stars | |
| The burrows (xenocrypt) | `nest` | No front line, five holes. Stay close to the core | White halls next to dark burrows is a hard contrast, on purpose |
| Broken deck (xenocrypt) | `islands` | Mag plates, rams and grenades: anything you knock sideways is gone | Whether throwing them off is too easy |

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
