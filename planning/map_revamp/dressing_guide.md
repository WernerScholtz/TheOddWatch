# Dressing a map

How to furnish maps so that they feel lived in. What to say with it is in [world_bible.md](world_bible.md). Project rules are in `AGENTS.md`; they all apply here (no em dashes, no cone lights, no plain boxes for rooms, sentence case).

The bar: a stranger who sees one screenshot should think this is a studio game, and should be able to guess what the place was for. Werner's complaint about the old maps was that they were **empty**: no character, no props, no depth, nothing that says who lived there.

## The parts

| File | What it is |
|---|---|
| `src/world/stage/matter.ts` | `M.*`, the material shelf (`M.paint`, `M.steel`, `M.wood`, `M.cloth`, `M.glow`, `M.glass`, ...), and `TINT` ship colours. Every prop is made of these; never create a three.js material for a prop |
| `src/world/stage/model.ts` | `prop((m, ...args) => {...})` and the `Model` builder: `box`, `cyl`, `lathe`, `ball`, `tube`, `plate`, `sheet`, `surface`, `geo`, `print`, `add`, `solid`, `light` |
| `src/world/stage/prints.ts` | `print(key, w, h, draw)` for anything drawn on a canvas (posters, labels, screens, stains) and helpers `paper`, `text`, `lines`, `stripes`, `scuff`, `blot`, `tape`, `creases`; `FONT` |
| `src/world/stage/stage.ts` | `Stage` and `Spot`: placing things. `WallSpot`, `RoomSpot`, `WallBay` |
| `src/world/props/*.ts` | Prop libraries. `library.ts` lists them for the workbench |
| `src/world/walls/*.ts` | Wall and ceiling styles |
| `src/graphics/surfaces.ts` | Floor and wall coverings (`lino`, `boards`, `tread`, ...) |
| `src/world/dressing/<map>.ts` | One `Dressing` per map, registered in `src/world/dressing/index.ts` |

## Making a prop

```ts
export const stool = prop((m, seat: number) => {
  m.cyl(0.18, 0.05, M.leather(seat, { wear: 0.8 }), { at: [0, 0.44, 0], bevel: 0.02 });
  for (const x of [-0.14, 0.14]) m.tube([[x * 0.7, 0.43, 0], [x, 0.01, 0.1]], 0.013, M.steel(0x8d9294));
  m.solid(0.36, 0.49, 0.36); // only for things Patch cannot step over
});
```

- Metres, Y up, standing on `y = 0`, **front towards +Z**. Wall things have their back at `z = 0`. Ceiling things hang from `y = 0` downwards.
- `box(w, h, d, matter, { at, rot, bevel })` stands on `at`; `mid: true` centres it. `rot` is `[tip, turn, roll]` in degrees.
- **Real shapes, real construction.** Think about how the thing is made: legs, brackets, hinges, seams, screws, feet, handles, a cable that goes somewhere. A thing the size of a chair deserves 300 to 1,500 triangles, a hero piece up to 15,000, a mug 150. Everything bigger than a hand gets a bevel. Round things get enough `sides`.
- **Real sizes.** Patch is about 1.6 m tall, a door 2.2 m, a table 0.74 m, a chair seat 0.45 m, a counter 0.92 m. Halls are 9 to 30 m high, so big things may be big.
- Colours are albedo: between about `0x141414` and `0xd8d8d8`, and duller than you think. The lamps and the grade add colour. Save strong colour for the few things that should be seen.
- `wear` 0.2 for something loved, 0.5 normal, 0.8 for a workhorse.
- `M.glow(color, power, mode)`: about 0.8 a screen, 1.5 a sign, 3 a lamp tube. Modes: `steady`, `faulty`, `blink`, `pulse`, `screen`, `alarm`, `flame`, `battery`, `chase`. Anything that glows also needs a `light(...)`, or it lights nothing.
- Light is baked once and free afterwards. `light([x, y, z], color, strength, reach, aim?)`: a screen 0.6 / 2.5 m, a neon sign 1.5 / 5 m, a desk lamp 1.5 / 5 m, a caged wall lamp 2 / 7 m, a hall lamp 8 m up 5 / 15 to 20 m aimed `[0, -1, 0]`.
- `solid(w, h, d, at, turn)` stops Patch, aliens, shots and building. Give one to anything knee high (0.5 m) or more that is not on a wall. Patch can stand on solids. From 1.5 m up they block sight and throw shadows. Several small boxes follow an odd shape better than one big one.
- Variants through arguments (`crate(w, h, d, color, label)`), randomness through `m.random()` (the same every time).
- Prints: about 250 pixels per metre, larger for small type. Real words, in the voice of the world bible. Lettering never smaller than 14 pixels. Wrap long text with `lines`. Share prints between props where you can: one map's prints must fit in 2048 x 4096.
- Export `samples()` and add the file to `library.ts`.

See it on the workbench, one picture per row of props:

```
npx vite --port 52xx --strictPort &
node tools/shoot.mjs --url http://localhost:52xx/ --bench freight --out shots/freight
```

Then **look at the pictures** and fix what is wrong. Do this many times. Compare with how the real thing looks. Typical faults: legs that poke through, floating parts, parts inside out (missing faces), scale of the grain, everything the same clean brightness, plain boxes, no silhouette, print upside down or stretched.

## Placing things

```ts
stage.spot(col, row, yaw, (s) => {          // tile coordinates of the floor plan, then metres inside the group
  s.put(table(1.4, 0.8, 0xb9b09a), 0, 0);
  s.each(chair(0x9a5a2c), [[-0.4, 0.75, 180], [0.4, 0.8, 165]]);
  s.put(mug(0xd8d2c0), 0.3, 0.1, 40, { y: 0.755 });
});
stage.wall(col, row, width, (w) => {...});  // on the nearest wall: x along it, y up, +Z into the hall
stage.room('cabin', (r) => {...});          // behind the wall: z = 0 at the opening, back wall at z = -r.depth
stage.eachWall((bay, w) => {...}, 3.2);     // every bay of every wall, for wall styles
```

- `put(model, x, z, yaw, { y, abs, scale, stretch, tint, solid, tip, roll, over })`. `yaw` in degrees; `tip` and `roll` for things that fell over.
- `lay(print, x, z, width, yaw)` puts a print flat on the deck, `stick(print, x, y, width)` on the wall.
- `light`, `cable`, `hum(kind, x, z)`, `vent`, `note(id, x, z)`, `actor(model, x, z, yaw, update)` for the few things that move (each is a draw call: keep it under 25 per map).
- Rooms are declared in `rooms` with `{ id, at: [col, row], w, h, sill, depth }` and cut into the wall. `r.shell({...})` builds floor, walls and frame. Give an open one something that explains why Patch cannot walk in: a counter, a rope, a half-lowered shutter, a glass pane. Light every room from inside: a lit window is worth ten crates. Rooms may sit above each other (`sill: 4.6`).
- `without: [...]` switches off parts of the plain ship (`ribs`, `pipes`, `band`, `skirting`, `neon`, `machines`, `worklights`, `sconces`, `ceiling ribs`). A good dressing replaces most of them.
- `decks`, `wall`, `ceiling` choose coverings from `surfaces.ts`; `mood` changes lamp colour, haze and grade. `mood.haze` is how much the air catches the light (0.008 normal, 0.02 steam): every lamp you place glows in the air around it by itself, so never build a beam.

**A thing on the floor that wants to be seen** (the E in the sand on the casting line): `stage.keepSeen.push({ x, z, r })` keeps the scenes of `openFloors.ts` off it.

**Something big in a gap** (the show street of the Broken deck) goes well under the decks or well over them, `solid: false, over: true`, so that it stands in nobody's line of fire. One that moves is an `actor` and brings no light: put its lights beside it with `s.light`.

**Things that are not nailed down** go through `stage.loose(kind, x, z, { yaw, y, tip })`, with a kind from `LOOSE_KINDS` (`src/world/props/looseKinds.ts`). Most of them are scattered by rule: `LOOSE_THINGS` in `src/world/dressing/loose.ts` lists the piles of a map and its game. A new kind needs a model whose origin is where it stands, the height of its centre of mass, and what it touches the floor with (`ball`, `rings` or `points`). They are small things: nothing a player would expect to hide behind.

## Composition

1. **One hero** per map that can be seen from far away, and one medium landmark in every hall, so that a player always knows where they are.
2. **Clusters, not sprinkling.** Things stand where people used them. A scene has one big, a few middle and many small things, and empty deck beside it.
3. **Every scene answers a question**: who was here, what were they doing, what happened next? If it answers nothing, it is clutter, and clutter goes along the walls and up high.
4. **Depth in layers**: rooms behind the walls, things on the walls, things in front of them, things overhead (cables, ducts, banners, washing, hoists), and something moving.
5. **Contrast**: warm lit rooms in dark walls, a dark corner beside a bright one. Not every bay lit, not every bay full. Repeats are fine if every third one is different.
6. **Light tells where to go**: brightest near the core, coldest or reddest at the breaches.
7. The nearer to a breach, the more damage: panels torn, things pushed over away from the hole, resin on top of ordinary objects.

## Rules of play

The dressing must never cost the player a fight.

- **Lanes stay open.** Aliens need the width; the Matriarch needs 4 m clear all the way. Keep the middle of every lane free: furniture hugs the walls (up to about 1.6 m from them) or stands in islands with 4.5 m on both sides. Low clutter under 0.4 m without a `solid` may lie anywhere, but thin it out in lanes.
- Leave most of the deck free to build on. Roughly 85% of each lane must stay buildable.
- Leave wall space for traps: relief up to 0.45 m is fine (traps mount on top of it), deeper things block. Along every lane at least half the wall between 1.3 and 5 m up must take a trap.
- Keep clear: 4 m round gate tiles, 6 m round the core, 2 m round room props and the player's start, stairs and ramps entirely, bridge decks except their edges.
- Nothing thin and head-high on open deck, where it would hide aliens or catch the camera. Nothing big and glowing at eye level in a lane.
- Red and green lamps already mean things (alarm, breach state, trap state). Do not use pure red or phosphor green for decoration on the deck.
- `npx esbuild planning/map_revamp/check_routes.ts --bundle --platform=node --outfile=/tmp/cr.cjs && node /tmp/cr.cjs` walks every route around the furniture. No `BLOCKED`, no `!` lines.

## Cost

Per map: up to 900,000 triangles of furniture, 700 lights, deploy under 2.5 s, and at least 100 fps in the shot tool at 1600 x 900 from the player's view. `X.stageReport()` prints the size; the shot tool prints it too, and `--perf` adds frame rates. If a map is too heavy: fewer sides on small things first, fewer repeats second, never fewer kinds.

## Before you hand in

- `npx tsc --noEmit`, `npm run build`, route check, no console errors in the shot tool.
- Pictures from the player's height along every lane (at least one every 15 m), both ways, plus `map=map` and `top=top`. Look at every one of them as a critic: where is it empty, where is it a mess, what is floating, what repeats, what would a player remember?
- Search your files for U+2014.
- Commit in sensible steps with a plain message, ending with `Co-Authored-By: Claude Code <noreply@anthropic.com>`. Do not push and do not touch other branches.
