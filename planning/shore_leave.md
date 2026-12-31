# Chapter two: Shore leave

Chapter one, "Clear the Decks", is about keeping the hive out. Chapter two goes to their place. Three missions off the ship, each with its own world, played on the front foot: this time the nests are what is being attacked, and the player brings the defenses to them.

Status and what is left to do are at the bottom.

## The story

After the atrium the ark is quiet. Then Patch's broom cupboard sneezes. (The player sees this: `crumbScene`, right after the finale.)

The egg in the vault hatched before anybody got there. What came out walked upstairs, found the warmest thing on the ship and has been living in his mop bucket since. Patch told Solaris it was a cat. He calls it **Crumb**. Crumb hums along when Solaris sings, and every queen within a light year can hear it. As long as it is on board they will keep coming, and it is not a stowaway anyway. It is a child somebody stole.

So it has to go home. Nobody votes. Patch has already packed a mop.

- The way there is under the keel. The hull did not just get holed: something is holding on to it. It is a living ship, older than the ark and very large, and the hive rides in it like a worm in an apple. Mission one goes down its throat.
- Its heart is choked by nests. The player burns them off, the heart beats properly for the first time in nine hundred years, and it lets go of the ark, gently. It asks where to. Patch gives it a sticker and the name **Biscuit**.
- Biscuit takes them to a red star, low on the horizon of a world where it is always evening. This is where the queens come from, and where Walks-After's people came from as well. Their harps still stand on the shore, big as towers, out of tune. Tuned, they are the oldest trap there is: the lullaby was their song first.
- Behind the shore is the nursery, and in it is the **First Mother**. She does not know that they came to give anything back. To her they are the ones with the stolen child and a lot of guns, and she has a point.
- She cannot be killed, only made to hold still for a minute. Then Crumb climbs out of the bucket. Auntie, who has been trying to do just that since the stomach, tucks him in.

What each of the four says about it is their own story: Patch does not want to give the bucket back empty. Mags has never been on a planet. Oona wants to know who taught a ship to have a heart. Walks-After has come to kill the First Mother, says so at every landing, and does not.

**Tone** as before: funny first, sad a second later. Nobody explains it all. Nothing human died here. The hive is not evil, it is somebody else's family with very bad manners.

## How it plays

A mission is a map with four or so **stages**. A stage is to a mission what a wave is to a sector: it can be prepared for, it is started with `G`, it can be retried, and the run is saved in between.

**Crumb is the core.** The bucket stands on a set of legs Oona welded, with a loudspeaker and a parasol. Everything in the hive wants Crumb back and walks straight to it. When enough of them have reached it they carry it off and the stage starts again. Between stages the bucket gets up and walks to the next camp by itself.

**The hive has its own defenses now.** They are rooted, they can be shot by everything the player owns, and killing them is how a stage is won:

| | What it does | How to beat it |
|---|---|---|
| **Brood nest** | Five petals of horn round a glowing sac. Opens every few seconds and lets out a litter | Closed it shrugs off most of a hit; open it takes all of it. When it dies, everything it has borne drops where it stands |
| **Spore stalk** | A bulb on a long stem. Lobs acid at whoever and whatever is in reach | Thin, tall and weak: shoot the bulb, or get under it |
| **Auntie** | Not a defense: she comes up beside a nest with a lamp and an apron, walks to the bucket, picks it up and carries it home. Never hurts anybody. If she gets home it costs Crumb half his courage, and he walks back by himself | Shoot her until she puts it down, or shut the nest she came from: then she has nowhere to take him. Sentries hardly dare (a fifth). She cannot be killed, she goes home |
| **Lash** | A tentacle in the ground, coiled flat until somebody is near. Sweeps and throws | Stay out of reach, or cut it while it is down after a swing |

The rule that makes it offensive: **a nest never runs dry.** Waiting at the camp only makes it worse. Leave the camp to the sentries, go out and shut the nest. Defenses can be built anywhere on level ground, so a barricade in front of a nest and a row of spikes behind it is a good answer too.

**What a stage can ask for**

- `nests`: destroy all of them.
- `plant`: carry a charge to each mark, set it with `F`, and keep away. Every one that goes off wakes something up.
- `tune`: stand in the ring of a harp until it is in tune. It slips back while nobody is there. A tuned harp fights on our side for the rest of the mission.
- `walk`: the bucket walks a road while the stage runs. It stops when something is in the way or nobody is near.
- `boss`.

Doors of living skin keep the later parts of a map shut and open when their stage comes up.

`auntie: { first, every }` in a stage says when she comes. She carries the bucket back exactly the way she walked, so that way is always open. With nine good defenses round the camp she is stopped a few metres short of the bucket about nine times in ten; a thin camp needs somebody to go and see her.

`call: { first, every, pack }` is the hive calling: a long note, all nests stand open for a while (the best moment to shoot them), and out of each comes a pack that is `bent` on the bucket. It pays no attention to the player or to defenses and is twice as tough as its kind (`PACK_TOUGH` in `mission.ts`). A good camp stops it 7 to 24 m short of the bucket; five plain defenses do not.

There are no salvage drones out here. Bodies sink into the ground after a while.

## The missions

### 1. The Guest (`guest`, map `gullet`)

A throat as wide as a street, winding down through a living ship. Ribs as arches, wet walls that breathe, light that runs along the veins, teeth. Things it has swallowed in nine hundred years are stuck in the walls: a tram car, a lighthouse, half of a chapel, a probe that is still taking pictures.

1. *Knock knock.* Two nests in the throat.
2. *Loose teeth.* Three hooks hold on to the ark. A charge on each.
3. *The stomach.* A lake of acid with rib bridges, three nests, the first stalks.
4. *Heartburn.* The heart hangs over the last hall with four nests grown into it. When they are gone it beats.

### 2. Low Tide (`shore`, map `lowtide`)

A black beach under a red sun that never sets. A sea that glows where something moves in it. Bones of queens as big as churches, and the harps of the hunters between them. The only map with a sky.

1. *Footprints.* Two nests among the rock pools.
2. *First string.* Tune two harps.
3. *The causeway.* The tide is out, and will not be for long. Walk the bucket across, past the lashes.
4. *Last string.* The big harp under the cliff, with everything that lives there coming to complain.

### 3. The Nursery (`nursery`, map `cradle`)

A shaft wound with galleries, and on every ledge cradles, thousands, each made of something soft that belonged to somebody else. Dim, warm, amber and rose. It should make the player feel rude.

1. *Quiet please.* Down the first turns: three nests.
2. *House rules.* Set three loudspeakers, so that she can hear who it is.
3. *The First Mother.*

## How it is built

- A mission is a `SectorDef` with `chapter: 2` and a `mission`; its waves are its stages. Everything about running it is in `src/game/missions/`: `mission.ts` runs a stage, `types.ts` describes one.
- Nests, stalks, lashes, Auntie (`auntie.ts`) and the First Mother are aliens with `rooted: true`: the same table (`ALIEN_SPECIES`), the same hits, marks, sentries and numbers. `updateAliens` hands them to the mission instead of walking them. Their bodies are in `src/entities/hive/`.
- The bucket is `src/entities/hive/bucket.ts`. It stands on the core tiles; `pathfinder` is told when they move.
- Dressing, walls, props and prints work as in [map_revamp/dressing_guide.md](map_revamp/dressing_guide.md).

## Balance, as the bot sees it

`tools/play/mission_play.js` plays like a decent player who does not dodge: 49 upgrades, nine defenses a stage, 400 damage a second. Seconds per stage, and in brackets how often it fell over:

| | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| The Guest | 71 (0) | 82 (0) | 202 (4) | 179 (2) |
| Low Tide | 113 (1) | 177 (0) | 238 (2) | 214 (4) |
| The Nursery | 246 (6) | 190 (5) | 292 (11) | |

The bot takes options in `window.__missionOptions` (set them with `--eval`, see the top of the script): `camp` is how many defenses it buys per stage, `better: false` leaves them without upgrades, `tough` multiplies the health of the packs.

- `hp` of a stage is for what walks. What is rooted has the same factor times `tough` (nests 0.6 to 0.9). The First Mother has 35 % of what the table says, and defenses do a fifth to her: somebody has to come and see her in person.
- A nest further than 36 m from the player, that nobody has shot at for eight seconds, takes more than twice as long between litters. So one nest at a time is a plan, and it is meant to be.
- When a stage is won, defenses with nothing left to guard within 46 m are folded up and paid back in full.

## Things that went wrong once

- A floor painted over the end of a ramp leaves a step of a metre. It looks like nothing and seals the way for everything on foot. Ramps go on last, and `tools/play/mission_routes.js` says whether every nest reaches the bucket.
- What is rooted is laid out before the stage starts, so its health must not come from the wave that runs (`host.stage`).
- A stage can end at any moment, also while Auntie has the bucket under her arm or a line hangs from something. Everything that holds a reference to the bucket or an alien must survive that.
- What is asleep, rooted behind a shut door or already dead must not be aimed at: anything that picks a target asks `exposed(alien)`, anything that lands somewhere asks `barred(x, z)`.
- Walkers push the player out of the ring of a harp. That is on purpose, but a script that stands still loses.

## Status

- [x] Mission code, nests, stalks, lashes, bucket, doors
- [x] The Guest
- [x] Low Tide
- [x] The Nursery and the First Mother
- [x] Star chart page, story, scenes, all four voices, notes to find, specimens in the lab
- [x] Played through by script, balanced by a bot
- [x] Auntie, the call, and Patch mopping round the bucket
- [x] Reviewed by a second model, eighteen findings fixed
- [ ] Played by hand, by somebody with thumbs
