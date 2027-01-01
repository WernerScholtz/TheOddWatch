# Rooted enemies and bosses: review
Pictures: S/game = as played, S/review = own strips on the bench. Strips of stills only, no sound, no live play.

## Brood Nest
Looks 8, movement 6.5
Good, leave alone: the opened flower (S/review/nest.png top right): eggs with young in them, lashed petal rims, tongues. The bark with light in its cracks on the bench. The roots.
1. BUG, small. Dying, two tongues stick out through the closed petals low down left and right (nest.png, row 2, second picture, 0.65 s after death), then lie across the roots. Cause: broodNest.ts:407: the first joint is thrown 1.5 rad outward at once, while the petals in front of it lay out only 0.3 to 0.62 and slower (broodNest.ts:398). Fix: lower the first joint to about 0.35 and put the curl in the last three, so that they slump inside the cup; or hold the 1.5 back by how far the petal has really opened.
2. TASTE, medium. It does not fall in when it dies (nest.png, row 2, last two): dark, petals a little apart, still as tall as before. It reads as switched off. Cause: broodNest.ts:398: `wide` is the only thing that death moves in the petals. Fix: let each outer petal go at its own moment (reuse q.late times 3), two fall right out (wide about 1.0), one folds inward at its middle joint, and the sac sinks.
3. Unexplained, worth a look first. In the game the closed nest is flat orange with pale lozenges, and its dark bark with the glowing cracks is gone (S/game/rooted1.png, pictures 1, 3, 6; S/game/a.png, picture 1). On the bench it is there, also in warm light (S/review/close.png, bottom left). So the best detail is lost where it counts. Cause not found. Compare S/review/nestfar.png, the far body in the same light.

## Spore Stalk
Looks 8, movement 7.5
Good, leave alone: the open bulb (S/review/stalk.png, top, third), the wind-up and the throw (row 2): it leans back, whips forward and opens late. The thorned stem with the light climbing its ducts.
1. TASTE, small. Death is too quick and then over: upright at 0.2 s, flat at 0.65 s, and the next two pictures are the same (stalk.png row 3). Cause: sporeStalk.ts:327: one lean for the whole stem with damping 1 and no delay along it (last argument 0), so it neither buckles nor settles. Fix: delay 0.25 and damping about 0.55, and a bounce of the head by arm.land as the lash does it, petals dropping 0.3 s after the head.
2. BUG, small. Lying dead, the lowest petals of the bulb go into the deck (row 3, second picture: a pale cut edge at the floor). Cause: sporeStalk.ts:297: the neck ends at y 0.55 while the petals open to 0.42 to 0.72 of their reach (sporeStalk.ts:338). Fix: end the neck at about 0.9, and let the petals on the lower side stay shut.
3. TASTE, medium. The fronds at the foot are the plainest part, and the part at the player's eye height (S/game/rooted1.png, pictures 2, 4, 7): seven smooth, equal, plain green straps, like a potted agave. Fix in the frond sheets above sporeStalk.ts:280: lengths from 0.6 to 1.3, one broken and one dry, torn rims, pale veins that catch the light, hairs along the rim as on the bulb.
Not judged: the bulb in the game, it is above the frame in all three pictures.

## Lash
Looks 8.5, movement 7
Good, leave alone: suckers, plates, hook, the closed mouth, and the whip of the slam (S/review/lash.png row 2): the base falls first and the hook last.
1. TASTE, small. The mouth does not notice the arm: in lash.png rows 3 and 4 the lips stand as before while the arm crashes down between them. From close by (close2.png, bottom, second) I saw no clear cut of one through the other, so this is not a bug. Cause: every lip gets the same opening at the end of lash.ts (`l.to(on, out ? 1.5 : 0.8`), whatever the arm does. Fix: when it slams, kick the two lips nearest to the front down by about 0.4 rad on the first joint, and let their springs bring them back.
2. TASTE, small. After the blow it is a log: four pictures over half a second are the same (lash.png row 3). The comment says that it jumps once before it lies still, and nothing of that shows. Cause: lash.ts:267: arm.land holds points 2 to 4 at their height, and calm is only 0.28. Fix: a real rebound (the middle up 0.5 m at 0.12 s, the hook 0.3 m at 0.2 s), then the hook dragging and scratching back towards the hole for the rest of the 1.9 s.
3. TASTE, small. Dead looks like a missed blow: the same pose, a little greyer (row 4 against row 3). Cause: LIMP, lash.ts:246, is nearly SLAMMED. Fix: let it topple sideways in a loop, half of it slipping back into the hole, belly up so that the suckers show.

## The Heron
Looks 8 (head 8.5, arms 7.5), movement 7. The head was seen in stills only.
Good, leave alone: the face in the game (S/game/h.png, pictures 3 and 7): brows, lids, slit eyes, lights, weed and barnacles. The rest pose of the arms, and toothed suckers from close up (S/review/heron.png, last).
1. TASTE, medium. The fall has no weight after it lands. In heron.png the arm is halfway at 0.05 s, down at 0.23 s, and the next four pictures are one and the same. Cause: heron.ts:173 and 174: the delay along the arm is only 0.02, so that it drops as one piece, and land (grown.ts:237) gives back only 0.22 of the speed at the three points. Fix: delay about 0.1 so that the tip whips down last, one rebound of the middle by 0.8 m, then a slow drag of the tip while it lies.
2. TASTE, small. The lights along the flanks read as a string of white buttons (heron.png, pictures 5 and 9): one row on each side, nearly equal steps, smooth discs. Cause: heron.ts:104 to 110: steps in i with a jitter of 0.3, a narrow band of 0.34 rad, bump 0, span 0.55. Fix: clusters of two to five with gaps between them, a band of about 0.9 rad, sizes from 0.3 to 1.6, each sunk in a wrinkled lid of skin. The head has this already, and it looks right there.
3. TASTE, medium. The arm stands in the lake like a post: no ring, foam or wet edge where it comes out (h.png, last two). siege/heron.ts:225 and 230 splash only when it comes and goes. Fix: a small ring of foam that follows its foot while it is out, and water running off it in the first two seconds.
Not judged: how the arm picks somebody up, and the head when it is hit.

## Auntie
Looks 8, movement 6
Good, leave alone: face and eyes, ruff, apron, the reach for the bucket (S/review/auntie.png row 3), and her death (row 4): she sits down in her skirts and the lamp goes out. That is the best death of the six.
1. BUG, small. The bow hangs in the air behind her. From the side there is clear background between it and the dress (S/review/close2.png, top right; auntie.png, all side views; also S/game/a.png, picture 3). Cause: auntie.ts:378 and 387: the loops go out to z -0.78 and the knot sits at -0.6, while the band at the back (auntie.ts:372) ends at about -0.46. Fix: bring the knot to about -0.47 and the loops to -0.5 to -0.6, lying on the bustle, and move the start of the tails (auntie.ts:155) along. From the side the loops are also a stack of flat steps: more sides, or a softer fold.
2. TASTE, medium. She glides like a chess piece. In four pictures of the walk (auntie.png row 2) the skirt, arms, shoulders and head hardly change; only the ribbons do. Cause: auntie.ts:822 to 850: a bob of 0.03 m, turns of 0.02 to 0.06 rad, hem waves of 0.03 to 0.055. Fix: about 2.5 times the sway in hip and chest, with the chest later than the hip; the hem kicked out by each step, with a wave running round it; folded arms that lag by a few centimetres, and the head kept level by the neck.
3. BUG, small. While she reaches and carries, the tip of the lamp hangs in the sleeve of the big arm (close2.png, bottom left; auntie.png row 3, last two). Cause: auntie.ts:885: the lamp arm only follows the bow, and does not make room for the big arm on its side, which auntie.ts:865 sends out to z 1.36. Fix: turn lampArm about 0.35 rad outward and lift it 0.2, both times `wide`.
Further, TASTE, small: from the side and from behind the bonnet is a smooth thimble (auntie.png, pictures 3 and 4; a.png, picture 3). The flutes at auntie.ts:505 are only 0.016 deep and fade out to the back. Fix: gathers of 0.04 that run together at the crown, a band, and a dent.
Not judged: whether the parasol of the bucket goes through her ruff while she carries it (a.png, pictures 4 and 5: it comes very close).

## First Mother
Looks 7.5, movement 7
Good, leave alone: the whole picture in her room (S/game/m.png, both), crown with drops, mantle, petals with beads, the eggs with young in them, the careful hands.
1. BUG, medium. The scythe is not joined to the arm. Its root is a plank with a square end that lies beside the wrist, grain and all, and from the front it looks as if it hung loose under the cuff (S/review/close2.png, first; S/hive/mother8.png, top left; S/game/m.png, bottom left). Cause: firstMother.ts:576 and 577: the blade starts at wrist + 0.35 at half its width at once. Fix: start it at 0 and let it swell over the first 12 percent, and put a knuckle over the joint: a clay or orb collar of horn as at the elbow (line 562), with two or three cords running on into the back of the blade.
2. BUG, small. The plates on her arms float: a dark slit with light behind it runs between the plates and the flesh (S/review/close.png, top left and right). Cause: firstMother.ts:550, where the middle is lifted to 1.35 times `lift` and the ends to `lift`, while the arm gets thinner towards the elbow; lifts are at lines 560 to 566. Fix: take the lift from the radius of the arm at that t minus 0.06, and close the edge with a strip of membrane or a second row of hair.
3. BUG, small. The upper part of the careful arms begins with a cut edge below the shoulder, as a sleeve pushed over a stump (close2.png, third; close.png, left). Cause: firstMother.ts:600: a sweep of its own that starts at y + 0.2 with almost its full 0.27 and is shut flat, over the clay stump of line 359, which is 0.42 to 0.3 thick. Fix: taper its first 10 percent into the stump, or let the stump run 0.5 further down and cover the join with hair.
Further, TASTE, small: the blows freeze. After the sweep and after the slam she holds one pose (S/review/mother.png row 2, and row 3, last three); in the game for 2.1 s (REST_AFTER). Cause: firstMother.ts:758, and the sway of 0.03 to 0.07 rad at line 762. Fix: in `down`, let the shoulders heave at 0.5 Hz with about 0.12 rad, and drag the blade back over the last second. The fringe of the veil ends in cut tubes (close.png, top right; firstMother.ts:543): taper to nothing.
Not judged: call, throw and kneel in motion, and whether the blades touch the eggs in the slam (mother.png row 3 looks close).

## All six, most valuable first
1. First Mother: join the scythes to the wrists (BUG, medium)
2. Brood Nest: find out why the bark turns flat orange in the game (unexplained)
3. Auntie: a walk with hips, hem and lag (TASTE, medium)
4. Auntie: bow onto the dress (BUG, SMALL FIX)
5. First Mother: plates down onto the arms (BUG, SMALL FIX)
6. First Mother: shoulder seam of the careful arms (BUG, SMALL FIX)
7. Heron and Lash: rebound and drag after the blow, one fix of the kind: grown.ts:237 and the two lean calls (TASTE, medium)
8. Auntie: lamp out of the sleeve (BUG, SMALL FIX)
9. Brood Nest and Spore Stalk: a death that buckles and settles; tongues inside the cup, petals out of the deck (BUG and TASTE, medium)
10. Heron: lights in clusters (TASTE, SMALL FIX)
11. Spore Stalk: fronds with wear (TASTE, medium)
12. First Mother: heaving after a blow, fringe with pointed ends (TASTE, SMALL FIX)
