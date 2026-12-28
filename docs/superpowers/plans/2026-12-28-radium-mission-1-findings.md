# What the mine spike found (Radium Mission 1, Task 1)

2026-12-28. The code is on the branch `spike/mine`, never to be merged. Sixty stills, the limit; each was
opened, most of them side by side on a contact sheet. Nothing was watched moving. The stills are in
`scratch/shots/` (not tracked) under the names given here.

## What was changed in the plan because of this

The rulings on the pre-flight scan went into the plan in the same pass; those are marked (scan).

- **Task 2:** the contract gives a cavern's greatest half-width under a given hill; a second still for the mouth, a wrong `?stand=` that only warns, and notes in the same change (scan).
- **Task 3:** `MINE.rough` 0.45, and the bay drawn out 4 m back to a 0.6 m round; mouths found as exactly as the portal's; a cavern under too low a hill refused, and depth 0 outside a mouth (scan).
- **Task 4:** smooth noise on a 1.1 m lattice, walls cut every 1.2 m of height, nothing of the cave on the portal's face for its 4.6 m; tests by level cuts and timbering outside the bore (scan).
- **Task 5:** curtains that fade with depth and within 3 m of the camera, and that stand beyond a lit first cavern; the card 0.5 m bigger all round; no darkened rock; grey smoke written down for the canary's plan.
- **Task 6:** the low light 1.2 with ground colour `0x8a6a48`, still to be looked at; the halo 9 m across at 0.9, by day too; stills from 150 m on the line of the mouth; the cost of lights timed by drawing, not by frames (scan).
- **Task 7:** a bulb over each lever, one weak real light at the nearest junction, and the points' own lamp in the bay.
- **Task 8:** Rear lookout on the track 9 m behind the tail; the other eight views 9 m ahead, as planned.
- **Task 9:** as planned (line, dot, list entry); the rule in one function that the game and the test both call (scan).
- **Task 10:** its free-camera places given from a label before the curve, since `locate` does not walk back.

**The inside can be made black by the look alone.** Forty metres in, at noon, every pixel is exactly 0 (Q4).
Nothing has to go to the user.

## The two scenes

- `scene-spike-mine`: the brief's hill (radius 80 m, 40 m high, at `split`). Used for Q1, Q2 and Q3. Its one way
  in lies **across the points `fork`**, the case the plan forbids, so it is no good for judging a mouth.
- `scene-spike-mine-b`: the same line with the hill moved (plan 72, 84; radius 74 m; 40 m high), the stub road
  cut short to stand clear of the portal, and a label `in` on the first narrow straight. One clean mouth, at `in,20`,
  on straight track 26 m before the radius-36 curve; everything beyond is under the hill. Used for Q4 to Q8, Q10, Q11.

**A trap in `locate`** (`src/layout.js`): a negative distance does not walk back along the line. It runs straight on
(or on round the arc) from the labelled piece. The free camera (`at=<label>,-n`) is therefore off the track wherever
the pieces before the label curve. A train (`stand=<label>,-n`) finds its way back along the real track.
Task 10, Step 4 has `at=worked,-34` and `at=worked,-10` "on the radius-36 curves": use a label before the curve and a positive distance.

## Q1. Points under a hill today

Tried: `q1-cab`, `q1-toe`, `q1-back`. From the toe the branch runs into the straight road's right-hand wall. Looking back from
beyond the heels, the wall between the roads stands across the branch, over its near rail, and the end of the branch's
own lining stands as a thin blade at the edge of the straight road. A dead end is not closed either: past the buffers the lining is
open and green hillside shows.

Decision: today's lining cannot be used at points or at a dead end; a mine must leave it out altogether.

## Q2. One hollow shape

Tried: marching squares over the least of (distance to the track, less the bore's half-width), floor, roof and walls, faces inwards.

| Grid | Flat roof, plain walls | Arched roof, rough walls | Time to build |
|---|---|---|---|
| 1 m | 5,800 triangles | 7,776 | 51 / 103 ms |
| 0.75 m | 9,450 | 12,086 | 85 / 143 ms |
| 0.5 m | 19,314 | 23,318 | 147 / 270 ms |

These are for 222 m of track in tunnel. `renderer.info` agrees: 84,250 triangles hidden, 93,700 and 96,336 shown at 0.75 m; one more draw call.
With a cavern, bays and walls cut every 1.2 m of height: 13,816 (10,162 in scene b, 162 m of track).

Stills: `q2-cab`, `q2-toe`, `q2-back` (flat roof, plain walls): both roads clear, the nose between them in the right place, dead ends
closed, but it reads as a concrete box. `q2-back-arch` (the bore's own arch, walls pushed out by up to 0.3 m, flat facets): it reads as
rock at once. The swept alternative was not needed and not tried.

Two things the drawing must get right:
- **Roughness must be smooth noise, not a hash of each corner.** With a hash, thin bright spikes stood in the walls where
  marching squares leaves a very short edge (`q3-across`, `q3-along`). A hash of rounded coordinates could also give two
  copies of one corner different answers, and so a crack (from the code; none seen). Noise on a 1.1 m lattice in x, y and z,
  up to 0.45 m outwards, with walls cut every 1.2 m of height, was used from Q4 on and no spike was seen again.
- **The portal is 4.6 m deep and lies on the same surface as the cave.** Dark saw-toothed patches show in the portal's haunches
  (`q4c-none`, `q4e-10`). Leave the cave's walls and roof out for the portal's 4.6 m, or keep them 0.1 m behind it.

Decision: one hollow shape, arched roof, grid 0.75 m, smooth noise of up to 0.45 m, walls cut every 1.2 m.

## Q3. A cavern

Tried: 20 m long about `deep`, 8 m to each side, roof 10 m, springing 5.5 m, eased over 6 m. `q3-along`, `q3-across`, `q3-side`
(the last from 6 m aside, the camera let stand there). No land, no hill's skin and no daylight inside in any of them.
By script: the hill was at least 18.2 m over the roof; the only parts of the land inside the hollow are its flattened floor, at -0.30 m
and 0.03 m, under the cave's floor at 0.10 m. The walls run through into the neighbouring road (`spur`) where the two come near, as a union should.

Not tried: a thin hill. From the figures in `src/world.js`, the coarse land lies flat out to 9.5 + 1.2 x hill metres from the track and may begin to climb
one square's diagonal (14.1 m) sooner, so a cavern is safe with `halfM` no more than 1.2 x (hill over the datum there) - 4.6.
With a hill of 13.7 m that is 11.8 m.

Decision: a cavern is one more part of the same field; no second shell. The 4 m of hill over the roof stands, from the figures only.

## Q4. Black inside

The look replaced where the camera is in the hollow: sun, sky, stars, environment, hemisphere light and fog colour to nothing,
`dark` to 1, fog 6 to 70 m, all by how far the camera is from the mouth in a straight line, full at 25 m.

- **(a)** `q4a`, 40 m in along the track at noon, no train near: mean 0, greatest pixel 0.
- **(b)** `q4b`, the cab at `split,-12`, noon: the arc lamp lights rock, both roads and the chamber; mean 0.093. Near rock is almost white.
- **(c) from outside**, camera 30 m before the mouth, mean of a crop of the opening (44 x 46 at 618, 256):

| | mean | |
|---|---|---|
| nothing | 0.063 | `q4c-none`: rock and the curve plainly seen |
| rock at half colour for 20 m | 0.060 | `q4c-dim`: no use |
| five curtains of 0.32 | 0.0095 | `q4c-curt`: a black mouth |
| both | 0.0086 | `q4c-curtdim`: no better |

- **(c) from inside**, the engine standing at `bend,12` with its lamp on, mean of a crop round the engine:

| Camera | curtains fixed at 0.32 | 0.32 x (1 - depth) |
|---|---|---|
| 6 m in (`q4c-in26-fixed`, `-fade`) | 0.042 | 0.069 |
| 15 m in (`q4c-in35-fixed`, `-fade`) | 0.112 | 0.145 |

  Fixed curtains take away about 40% of what is lit beyond at 6 m and 23% at 15 m (where only one is still ahead). Faded ones are kept. In both, straight bands
  show on the ballast at the foot of each curtain from 6 m in, fainter when faded.
- **(d)** 20 m in, looking out: without a card the mouth is a dim night scene, on its way to a black hole (`q4d-hole`). With the card, in the hour's `horizon`
  colour, it reads as daylight (`q4d-card`, and `q4e-25`, where it is the only thing seen). At 10 m a sliver of the
  land shows beside the card (`q4e-10`): make it 0.5 m bigger than the bore all round.
- **(e)** Stills at 2, 10 and 25 m (`q4e-2`, `q4e-10`, `q4e-25`), and the picture's mean by script every 0.5 m from 4 m outside to 25 m in, looking in and out.
  No step from the light itself. But looking in, the picture jumped **up** by 0.013 to 0.019 as the camera passed through each curtain. With each curtain also
  fading over the last 3 m before the camera reaches it, no rise is over 0.003. The biggest changes left (0.068 looking in, 3 m outside; 0.075 looking
  out, 1.5 m in) are the portal filling the view.

Decision: replace the look; `MINE.deep` 25; five curtains, each `0.32 * (1 - depth) * min(1, metres still ahead of the camera / 3)`; the card, 0.5 m bigger all round; no darkened rock.

## Q5. How far the lamp carries

`split,-12`, cab. Mean of the gallery beyond the chamber, and of the chamber's far wall (28 m off):

| Fog's far distance | gallery ahead | far wall | |
|---|---|---|---|
| 40 | 0 | 0.002 | `q5-40`: the chamber has no back |
| 70 | 0.029 | 0.080 | `q4b`: the chamber is read, the gallery goes into the dark |
| 120 | 0.154 | 0.166 | `q5-120`: the buffers at the end are seen |

The beam casts no shadows, so it lights rock beyond rock: a side gallery's far wall is lit though the nose stands between.

Decision: 70 m.

## Q6. Lamps

Four real lights (`0xffb060`, power 60, distance 38, decay 1.6) at the nearest places, bulbs every 22 m, fog 12 to 180 m.
Gallery `split,-13`, cavern `deep,-8`. "Black": the share of pixels under 8 of 255.

| Low light | gallery mean / black | cavern mean / black |
|---|---|---|
| 0 | 0.140 / 11.6% | 0.112 / 6.7% |
| 0.2 | 0.148 / 11.1% | 0.122 / 5.5% |
| 0.32 | 0.153 / 10.9% | 0.128 / 4.1% |
| 0.45 | 0.157 / 9.9% | 0.135 / 3.2% |
| 1.2 | 0.184 / 4.6% | 0.169 / 1.4% |
| 1.2, ground colour `0x8a6a48` | 0.192 / 2.9% | 0.175 / 0.8% |

Stills `q6-gal-` and `q6-cav-` at 0.2, 0.32 and 0.45: warm and plainly a mine, but the three cannot be told apart by eye, and roof facets turned from the lamps are pure black.
`q6-gal-1.2`: much better, still lamplit, a few black facets. The brighter ground colour was measured only, not looked at. The cavern, lit from 9.4 m up, is dimmer than a gallery.

Cost: `renderer.render` and a one-pixel read-back, 300 of each in three interleaved rounds, 1280 x 577, in headless Chrome on the development machine. The clock reads in tenths of a millisecond.

| Lights | gallery median | cavern median |
|---|---|---|
| 0 | 1.1 ms | 1.3 ms |
| 4 | 1.3 ms | 1.4 ms |
| 8 | 1.3 ms | 1.4 ms |

That is 8% to 18% for four, under the plan's quarter, and close to the clock's own step. It says nothing of a tablet.

Decision: four real lights; a lamp every 22 m; low light 1.2 (not 0.32) with ground colour `0x8a6a48`.

## Q7. Levers

- Today (`q7-today`): no lever is seen; it is inside the lining.
- With a bay of 1.6 m, by script: the lever's middle is 1.60 m clear of rock.
- **The plan missed one thing: every set of points also has a lamp** (`src/world.js`, `sw.lamp`: white for straight on, amber for the branch), 2.9 m from the track,
  level with the toe, always alight. The bay holds it, 0.58 m clear. It is the bright dot in `q4b` and `q7-6`, and the best sign of a junction in the dark.
- The lever is **not** seen in the beam. At 12 m (`q4b`) the gallery's wall hides it; at 6 m (`q7-6`) it is outside the cone. From the figures it is in
  the beam only between about 7 and 9 m.
- A bulb over it (`q7-12-lamp`) is one more dot and shows no lever.
- `q7-12-light`: the bay drawn out 4 m towards the toe side, narrowing to 0.6 m, and one weak real light over the lever (power 8, distance 7):
  lever, points lamp and bay are all plainly seen from 12 m.
- The P key throws the points: the mode goes auto, branch, straight, auto. The points themselves moved only once the train moved on
  (`state` stayed `straight` while it stood; `branch` after 4 s under way, and the train took it).
- Clicking the lever was not tried.

Decision: a 1.6 m bay, drawn out 4 m back from the toe to a 0.6 m round; a small lamp over the lever with a real light, one, at the junction nearest the camera.

## Q8. Cameras

Before the change (noon, mine dark):

| View | `split,-12` | `deep` |
|---|---|---|
| Chase, Side-on, Orbit, Rear lookout | hilltop | hilltop (`q8b-`) |
| Trackside, Helicopter, Circling | hilltop | not taken |
| Head-on, Wheels | in the bore, 18 m ahead: lamp and windows, small | not taken |
| Cab | the train's own view, good | not taken |

**The Rear lookout goes to the hilltop too**, and its own pose (4.5 m aside) would be in rock. The plan's `'own'` for it is wrong.

After, 9 m ahead of the engine: `q8c-split` (dark: lamp, lit windows and the lit wall; the body is black), `q8c-deep` (lit: the whole front, good),
`q8c-bend` (lit, on the radius-36 curve: the engine is seen, the inner wall fills the right third).

By script, how much of the engine's front (20 points) is seen past the rock, in ten places on the curve, at the points and at `deep`:
5 to 10 m, all of it everywhere; 12 m, 80% at the worst; 15 m, none at one place; 18 m, none at two. The same from 9 m behind the tail: all of it everywhere.

Decision: 9 m ahead, eye 3.1 m, for every view but Cab, Rear lookout, Free and Walking; the Rear lookout stands on the track 9 m behind the tail, looking at it. No view keeps its own pose in a cavern. The pose works on the curve.

## Q9. What fits

A box on an `NR36` curve (radius 10.33 m), its least room to the narrow bore in metres, riding on two points 0.72 of its length apart
(what the engine uses for a vehicle that says nothing). Height is over the rails; rail top is 0.35 m over the datum.

| Wide | 5 m long: 3.4 / 3.8 / 4.2 high | 6 m: 3.4 / 3.8 / 4.2 | 7.5 m: 3.4 / 3.8 / 4.2 |
|---|---|---|---|
| 2.2 | 0.75 / 0.59 / 0.33 | 0.69 / 0.52 / 0.31 | 0.57 / 0.40 / 0.24 |
| 2.4 | 0.66 / 0.50 / 0.30 | 0.60 / 0.43 / 0.27 | 0.48 / 0.31 / 0.15 |
| 2.6 | 0.57 / 0.41 / 0.24 | 0.51 / 0.34 / 0.17 | 0.39 / 0.22 / 0.06 |
| 2.8 | 0.48 / 0.32 / 0.15 | 0.42 / 0.25 / 0.09 | 0.31 / 0.14 / -0.03 |

With the riding points closer (0.45 of the length, as Brass Halcyon's wheels are) a 7.5 m box loses 0.09 m or so: 2.4 x 3.8 has 0.22 m and 2.6 x 3.4 has 0.30 m.
The upper corners decide it, not the sides: a vehicle with a rounded or narrower top may be higher (Halcyon, 4.54 m, passes with 0.27 m).

Decision: the mine loading gauge, square-topped, is **2.6 m wide and 3.4 m high at 7.5 m long**, with its riding points between 0.45 and 0.72 of its length apart (at its very ends it would have only 0.08 m); 2.6 x 3.8 at up to 6 m, or 2.8 x 3.8 at up to 5 m, only if its riding points are about 0.72 of its length apart.

## Q10. The mouth from 300 m

One lamp 15 m in, the camera 300 m out on the line of the mouth. The opening is some 8 by 10 pixels.
- Halo 3 m across, curtains before the lamp (`q10-12`, `q10-21.5`): nothing seen, day or dusk.
- Halo 9 m across at opacity 0.9, no curtains (`q10b-12`, `q10b-21.5`): a warm glow fills the mouth in both, plain when enlarged, a small orange spot at full size.
  Mean of the opening 0.31 by day against 0.22, 0.12 at dusk against 0.06.

Both things were changed at once, so which of the two did it is not known. The lamp itself is seen only from within about 8 degrees of the mouth's axis (2.25 m of half-width at 15 m; 5.6 degrees at 23 m).
The portal's red brick wall, far bigger than the mouth, is what the eye finds first.

Decision: a halo 9 m across, opacity 0.9, never tied to `dark`; no curtain between the mouth and the first cavern's lamp; the mouth's axis to within 8 degrees of the piece of line it is to be seen from.

## Q11. The map

`q11` (the page): the hill is a plain brown patch with nothing of the inside in its shape. Over it are drawn the whole of the line inside, both dead ends too, a dark dot for the tunnel in the middle of it,
and "Tunnel" in the list of places. A train and the camera's wedge would be drawn in there too (from the code; none stood inside in the still).

Decision: hide the line past the first 25 m, the tunnel's dot and its place in the list. The patch may stay.

## Also found

- Smoke never goes darker than 0.3 (`smoke.uniforms.light` in `src/main.js`), so a smoking engine's puffs would show grey in a black mine. Not looked at.
- The cave needs `envMapIntensity: 0` and faces turned inwards only; both were used throughout.

## For the tasks

- **Task 3:** stands. Grid 0.75; `MINE.rough` 0.45; `MINE.deep` 25; `MINE.ahead` 9, `MINE.eye` 3.1; bay 1.6 m **plus a tail**: a span from (2.7 out, 1 back) to (2.7 out, 5 back), half-width 1.6 easing to 0.6. The junction test's figures for the bay itself hold.
- **Task 4:** stands: one hollow shape, no outer shell. Change: smooth noise and not a hash; walls cut every 1.2 m of height; no cave wall or roof on the portal's surface for its 4.6 m. About 60 triangles a metre of track, far under 40,000.
- **Task 5:** stands. `UNDER.far` 70; curtains kept, with the opacity in Q4's decision (fading with depth and within 3 m of the camera); card kept, 0.5 m bigger all round; no darkened vertex colours.
- **Task 6:** stands. `UNDER.hemi` 1.2, `hemiGround` `0x8a6a48`; `MINE_LAMPS` 4; halo 9 m at 0.9; curtains only beyond the first cavern.
- **Task 7:** changes a little. The points' own lamp needs the bay as well. Each lever gets a small bulb; one more real light (power 8, distance 7), or one of the four when the mine is dark, goes to the junction nearest the camera. A bulb alone is not enough.
- **Task 8:** one change: `viewIn('tail')` is not `'own'`; it is the same pose 9 m behind the tail. Eight views go ahead at 9 m.
- **Task 9:** stands: the line, the dot and the list entry. Nothing of the maze can be read from the patch.

## Not looked at

- Anything moving: every still had the world held still. The way in was measured every half metre, not watched.
- The Rear lookout's new pose (by script only), and Trackside, Helicopter, Circling, Head-on, Wheels and Cab at `deep`.
- A cavern under a thin hill; two galleries close together; the toy-brick look; timbering; ore; a bay's click; the lit mine through its mouth from outside.
- The curtains' last form (fading near the camera) from outside or for its bands on the ballast: measured on the way in only.
- Any hour but noon inside; Q10's dusk is the only other.
- A slower graphics card or a tablet.
