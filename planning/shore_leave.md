# Chapter two: Shore leave

Chapter one, "Clear the Decks", is about keeping the hive out. Chapter two goes to their place. Three missions off the ship, each with its own world, played on the front foot: this time the nests are what is being attacked, and the player brings the defenses to them.

Status and what is left to do are at the bottom.

## The story

After the atrium the ark is quiet. Then Patch's broom cupboard sneezes.

The egg in the vault hatched before anybody got there. What came out walked upstairs, found the warmest thing on the ship and has been living in his mop bucket since. Patch told Solaris it was a cat. He calls it **Crumb**. Crumb hums along when Solaris sings, and every queen within a light year can hear it. As long as it is on board they will keep coming, and it is not a stowaway anyway. It is a child somebody stole.

So it has to go home. Nobody votes. Patch has already packed a mop.

- The way there is under the keel. The hull did not just get holed: something is holding on to it. It is a living ship, older than the ark and very large, and the hive rides in it like a worm in an apple. Mission one goes down its throat.
- Its heart is choked by nests. The player burns them off, the heart beats properly for the first time in nine hundred years, and it lets go of the ark, gently. It asks where to. Patch gives it a sticker and the name **Biscuit**.
- Biscuit takes them to a red star, low on the horizon of a world where it is always evening. This is where the queens come from, and where Walks-After's people came from as well. Their harps still stand on the shore, big as towers, out of tune. Tuned, they are the oldest trap there is: the lullaby was their song first.
- Behind the shore is the nursery, and in it is the **First Mother**. She does not know that they came to give anything back. To her they are the ones with the stolen child and a lot of guns, and she has a point.
- She cannot be killed, only made to hold still for a minute. Then Crumb climbs out of the bucket.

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
| **Lash** | A tentacle in the ground, coiled flat until somebody is near. Sweeps and throws | Stay out of reach, or cut it while it is down after a swing |

The rule that makes it offensive: **a nest never runs dry.** Waiting at the camp only makes it worse. Leave the camp to the sentries, go out and shut the nest. Defenses can be built anywhere on level ground, so a barricade in front of a nest and a row of spikes behind it is a good answer too.

**What a stage can ask for**

- `nests`: destroy all of them.
- `plant`: carry a charge to each mark, set it with `F`, and keep away. Every one that goes off wakes something up.
- `tune`: stand in the ring of a harp until it is in tune. It slips back while nobody is there. A tuned harp fights on our side for the rest of the mission.
- `walk`: the bucket walks a road while the stage runs. It stops when something is in the way or nobody is near.
- `boss`.

Doors of living skin keep the later parts of a map shut and open when their stage comes up.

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
- Nests, stalks, lashes and the First Mother are aliens with `rooted: true`: the same table (`ALIEN_SPECIES`), the same hits, marks, sentries and numbers. `updateAliens` hands them to the mission instead of walking them. Their bodies are in `src/entities/hive/`.
- The bucket is `src/entities/hive/bucket.ts`. It stands on the core tiles; `pathfinder` is told when they move.
- Dressing, walls, props and prints work as in [map_revamp/dressing_guide.md](map_revamp/dressing_guide.md).

## Status

- [ ] Mission code, nests, stalks, lashes, bucket, doors
- [ ] The Guest
- [ ] Low Tide
- [ ] The Nursery and the First Mother
- [ ] Star chart page, story, scenes, all four voices
- [ ] Played through by script and by hand, balanced
