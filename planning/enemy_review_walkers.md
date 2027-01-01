# Third review of the six that walk: blows and deaths

Judged from stills on the bench, 1 January 2027. Nothing was seen moving or in the game.
Pictures: `walk`, `atk1` to `atk3`, `die`, `close`, `below` (.png) in the scratchpad folder `review2`; "r3 c4" is row 3, column 4.
On the bench a blow lands at t = 2.60. In the `atk` sheets every row is one kind of blow (0, 1, 2), from left to right in time.
"Likely" before a cause: read from the code, not tried. Where a sign of a turn matters, try it.

| | Looks (was) | Movement (was) |
|---|---|---|
| drone | 8 (7.5) | 7 (6.5) |
| Stiltmoth | 8.5 (8.5) | 6.5 (6) |
| squid | 8 (7.5) | 7 (6) |
| spitter | 8.5 (8) | 8 (7) |
| juggernaut | 8 (7) | 7.5 (6.5) |
| matriarch | 8 (7.5) | 6.5 (6.5) |

## Drone
- **BUG: the sting stings nobody.** At the landing and 0.1 s later the sting hangs over its own abdomen, a body's length behind the jaws (`close` r1 c3 and c4, `atk1` r3 c4 and c5). Likely `src/entities/beasts/skitter.ts:490-496`: only the root of the tail bends (0.52, falling to about 0), and the tail is no longer than the abdomen. Fix: in this kind also swing the abdomen up and forward (`skitter.ts:469`, where the blow gives it 0.05), and let the tail grow by about half while it strikes or for good. Goal: the tip passes the eyes at t = 2.60.
- **TASTE: lying flat, it looks as if its legs were cut off at the knee.** Four thighs side by side, all at one angle, the shins folded out of sight under the body (`below` r1 c3; from below in r1 c4 the shins are there). Likely the leg part of the ragdoll in `src/entities/aliens.ts` (from 1038). Fix: give each knee its own way out and its own bend, at least two shins visible on each side.
- Good, leave it: the rearing with the front legs up (`atk1` r2 c3), the curled legs of the death on its back, hair, eyes, the cracked red abdomen.

## Stiltmoth
- **BUG: a slit between the dead wings, with the deck showing through** (`close` r3 c2, `die` r2 c2 and c3). Cause: `src/entities/beasts/moth.ts:306`, where each wing droops to its own side and nothing keeps the inner edges together. Fix: a smaller sideways part (`0.3 + sm.flare`) for one wing, so that it comes to lie over the other, or keep the last flare (0.14, `moth.ts:303`) nearer 0.
- **TASTE: its three blows are one blow.** The wings go up the same way in all three and fill the picture, while the arms, black on black, hardly show (`atk1` r4 to r6). Cause: `flap` (`moth.ts:340`) does not know the kind. Fix: one with the wings thrown wide, one with them swept back like a cloak, one with a single beat forward at the landing. A little of the wing's ochre on the claws would let the arms be read.
- **SMALL FIX, BUG: the front leg goes dead straight, like a pole**, from just before the landing until 0.3 s after it (`atk1` r4 to r6, c3 to c5). Likely `moth.ts:238`, the step into the blow is longer than the hips go down. Fix: shorter step or lower hips, so that the knee always keeps some bend.
- **TASTE: on its side, a wing stays up as one stiff board after 3 s** (`die` r2 c5). `droop` (`beast.ts:654`) turns the whole wing and stops when one tip is down. Fix: give the outer half a second, later turn.
- Good, leave it: fur, antennae, the eyes on the wings, the cloak while walking. Seen from behind, the wing roots join the body well.

## Squid
- **BUG: the shot of the two clubs arrives late.** When the blow lands they still hang down in a hook; they are straight about 0.24 s later (`close` r2, 0.08 s apart). Cause: `src/entities/beasts/squid.ts:514` lets them go only when `blow` rises, 0.13 s before the landing at most, and the springs need longer. Fix: let them go out of the draw, as the sting does in `skitter.ts:490`: take the larger of the present value and `smoothstep(0.6, 0.85, b.charge)`, fade `coil` (`squid.ts:520`) by the same amount, and raise `lead` (`squid.ts:424`) from 0.06 if that is not enough.
- **BUG: a dead fin stands up like a sheet of card** (`close` r4 c4, `die` r3 c4). Likely `squid.ts:65`: the chain runs along the fin, so nothing can bend across it, and softer springs will not help. Fix: call `droop` for the fins in `faint` (`squid.ts:434`), and crumple the edge with a wave across the width as its light goes out.
- Good, leave it: the umbrella opening before the slam (`atk2` r2), the burst (`atk2` r3): three blows that cannot be mixed up. The arms while swimming, the brain under its clear skin.

## Spitter: the best of the six
- **SMALL FIX, TASTE: in the first blow it spits at the sky.** Head and jaws point steeply up just after the landing (`atk2` r4 c4). Likely the turn of the head in the block from `src/entities/beasts/spitter.ts:512`. Fix: up at the end of the draw, level and forward at the landing, and the nod down after it.
- **TASTE: two deaths are one.** v=0 and v=1 end in the same pose (`die` r4 c3 and c4). Cause not looked for; it may be chance on the bench. Check six deaths in the game; if they agree, roll one of them onto its flank.
- Good, leave it: the lunge, the swing with the throat blown up, the sacs that empty in death (`spitter.ts:575`), skin, teeth, toes.

## Juggernaut
- **BUG: it does not go limp.** On its back it sits up as a ball, as high as it stood, with the belly as two round lumps in front (`close` r3 c3 and c4). On its front the shoulders stay up and it seems to crouch (`die` r5 c3). Cause: it is the only one of the six without a `faint` (moth 300, drone 442, squid 434, spitter 575, matriarch 665), so nothing lets its back give way. Fix: a `faint` beside `blow` (`src/entities/beasts/juggernaut.ts:540`) with `b.slump` over spine, chest and neck, head and arms borne, and a thickness that suits the shell. On its back the curve has to open out.
- **SMALL FIX, TASTE: the paw of the swipe stays in the air** for half a second after the blow (`atk3` r3 c4 and c5). Likely the 0.3 s `hold` plus the slow way back, for all three kinds alike. Fix: in this kind let the paw go on across the body and come down on the deck during `hold`, with a jolt.
- Good, leave it: the slam from its hind legs with the fire in its belly (`atk3` r1) is the best blow of all. The shell, the horn, the weight in its walk.

## Matriarch
- **BUG: her blades strike her own lap.** In the crossing and the chop, arms and blades fold inward and end at her waist and over her own front tentacles, nowhere near whoever stands before her (`close` r4 c1 and c2, `atk3` r4 and r5, c4 and c5). Likely `src/entities/beasts/matriarch.ts:631-637`: elbow and blade (`ex`, `bx`) keep folding on the hit, with the same sign as in the draw. Fix: fold in the draw, open on the hit, so that the tips are furthest from her chest at t = 2.60, and only then fall. Look from the front for blades in tentacles.
- **TASTE: the thrust cannot be seen.** The short arms do it behind the long ones, which hardly move (`atk3` r6). Cause: `matriarch.ts:627-628`, the others get 0.25 and 0.35 of the movement. Fix: in this kind the long blades part wide to both sides in the draw, and the short ones come out between them.
- **BUG: the egg sac of a dead one stays a full, round ball**, in all three deaths (`die` r6 c3 to c5). Cause: `matriarch.ts:665` slumps only waist, chest and neck. Fix: let the three `sac` bones (`matriarch.ts:54`) sink and widen, as the spitter's sacs do, and let the eggs inside slide and go dark.
- Good, leave it: the face, the crown that opens, the rearing with all arms up (`atk3` r5 c2), the tentacles, the skirt.

## All six
- **SMALL FIX, TASTE:** `src/entities/beasts/beast.ts:731` draws the kind of blow freely, so one in three repeats the last one. Draw from the other two.
- Good: each is still drawn back right up to the blow, and then it goes fast. Keep the timing in `strikes`.

## Not judged
How smooth anything is between the pictures, sound, blows at a real target, the first blow that lands without being drawn back (`beast.ts:739`), the far bodies, strains, being hit, and the rooms of the game. Whether a body sinks a little into the deck: seen from below, the bench does not show where the deck is.

## One list, most valuable first
1. Matriarch: blades open outward on the hit. BUG
2. Juggernaut: a `faint`, so that it goes limp. BUG
3. Squid: clubs straight when the blow lands. BUG
4. Drone: a sting that reaches past its own head. BUG
5. Stiltmoth: close the slit between the dead wings. BUG, small
6. Matriarch: the sac sags in death. BUG
7. Squid: the dead fin folds. BUG
8. Stiltmoth: wings that differ for each blow. TASTE
9. Stiltmoth: the front knee keeps a bend. BUG, small
10. Matriarch: long blades part for the thrust. TASTE
11. All: never the same blow twice in a row. TASTE, small
12. Spitter: level head when it spits. TASTE, small
13. Juggernaut: the swiping paw comes down. TASTE, small
14. Drone: dead legs at different angles. TASTE
15. Spitter: check that its deaths differ. TASTE
