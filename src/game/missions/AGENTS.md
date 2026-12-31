# Chapter two: the landings

**Chapter two, "Shore leave"** (`planning/shore_leave.md`): three landings after the atrium (`guest`, `shore`, `nursery`) where the player attacks. They have a page of their own next to the deck plan. A mission is a `SectorDef` with `mission`, and its waves are its stages (`nests`, `plant`, `tune`, `walk`, `boss`).

- Crumb in the mop bucket is the core, and the bucket walks (`carrier.ts`). `src/game/missions/mission.ts` runs a stage, `growths.ts` the things that are rooted, `firstMother.ts` the boss, `types.ts` says what a stage can ask for, `talk.ts` holds every line said on a mission. Bodies are in `src/entities/hive/`.
- **The call** (`call: { first, every, pack }` in a stage): all nests stand open and a pack (`bent`) comes for the bucket alone.
- Anything that picks a target by itself asks the engine's `exposed(alien)` first (asleep, rooted behind a shut door and dead ones are not), and anything that lands somewhere asks `barred(x, z)`.
- A stage can end while Auntie carries the bucket, a line is out or a charge is in the air: do not hold on to an alien or the bucket across that.
- **Auntie** (`auntie.ts`) steals the bucket. While she has it, `Carrier.taken` is true and nobody else can grab at it; afterwards it walks back along the way it was carried. `strikeDown` says `sent` for her: paid for, but not dead.
- Rooted species (`rooted: true` in `ALIEN_SPECIES`) go through `mission.drive`, never through the walking code. What a hit is worth comes from `mission.worth`.
- After any change to the layout, doors or furniture of a mission run `tools/play/mission_routes.js`: every nest and mark must reach the bucket. Lay ramps last in `layout()`: a floor painted over the end of a ramp leaves a step nobody can climb. `tools/play/mission_play.js` plays a mission like a decent player and says how long each stage took.
- Off the ship: `without: OFF_SHIP` in the dressing, living walls and vaults from `Body` (`src/world/walls/flesh.ts`), open country from `shoreExterior` (`src/world/shore.ts`), `keyFrom` in the mood for a sun that stands low.
