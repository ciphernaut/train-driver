# Checking your work
Moved from AGENTS.md on 2026-12-26. Read this before working on checks, tests, screenshots, baselines and sound measurement.

## A failing test must not take the machine with it

Every test file imports `assert` from `tests/assert.mjs`, never from `node:assert` (a test in
`tests/assert.test.mjs` fails if one does). A train, a block, a piece of track or a model reaches the
whole world through its references; when a comparison of one fails, Node writes both sides out in
full and passes them between its processes, and that took all the memory this machine has: on
2026-12-28 one failing `assert.equal(block.owner, null)` had the kernel kill the service the agents
run in, six times, with every agent in it. `tests/assert.mjs` compares anything big itself and
throws an error that carries neither side. It does not cover an error of another kind that holds
such a thing, so do not throw one from a test.

A test you are unsure of (new, hanging, or just changed with the engine) is run in a scope of its
own with a ceiling, where it can only kill itself:
`systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`
(the whole suite: `-p MemoryMax=12G`, `timeout -s KILL 420 npm test`). Exit 137 is the ceiling or the
clock. To find which statement it is, write marks with `fs.writeSync(1, ...)` between them.

Automated tests cover the voices, the world grower and the driving laws: `npm run test:all` runs `npm test` (Node, every `tests/*.test.mjs`: agents-doc, atomic, closing, check-drone, collection, couple, daylight, drive, fleet, gauge, grow, mine, pack, portraits, props, routes, run-world, settings, signals, sound-drone, shed, shed-look, steelworks, thornfield, through, train-parts, voices-drone, voices, wagons and worlds, among others)
and `npm run test:py` (Python through `uv`, `tools/measure_voice.py`). `node tools/check-voices.mjs`
checks the catalogue and prints whose voice each engine has; run it after changing `voices/` or
the facts in `src/roster.js`. `tools/voice-render.sh <engine> drone` renders a drive's continuous
voice (TRY=<drive>:<variant> one of its variants; BLOW=1 feeds `safetyOpen` to its driven
stand-in, e.g. with NAME=lift beside the closed control) and `node tools/check-drone.mjs
<render .json>` compares the lines it sounds at with what its plan says, within 3 dB.

Measured for the final Radium Queen pack (2026-12-26, measured, not heard): the closed-valve
drone renders `pulse`, `low` (since dropped) and `bell` (now `hum`), made before `mid` became the default, each had 8 of 8 lines readable and `check-drone` PASS
within 0.0 dB, raw peaks 0.1276, 0.1179 and 0.1229 (lines 55/110/165/220 and 58/116/174/232 Hz;
43/86/129/172 and 47/94/141/188; 68/136/204/272 and 73/146/219/292); the idle render used pulse
at raw peak 0.0255, idle/full 0.1998. `TRY=atomic:nope` and `VOICES=off` pulse both rendered
sample-identical to pulse (`uv run tools/same-sound.py`: 0 of 264,600 samples differ; peaks
0.1276 and 0.1276). With `BLOW=1 NAME=lift` the lift render peaked at 0.287 raw, last-2 s RMS
0.078095 against pulse 0.051219 (ratio 1.5247) and +101.88 dB in 600–2,400 Hz; `mix` was
44,100 Hz stereo, 264,600 frames, both channels nonzero, `rodRadiusM` 0.9 (WAV channel peaks
0.187256 and 0.899963; raw 0.023449 and 0.112695). The measured exhaust render (peak 0.1494,
source GWR 2251 No. 3205 nearest, scale 0.875) measured 1.59 beats/s from 18 beats, fitted band
128 Hz Q 2.68 against the entry's 134 Hz (-4.5%), attack 0.102 s vs 0.098 s, decay 0.142 s vs
0.14 s, unevenness 0.21 vs 0.23; the plain exhaust (peak 0.1843, generic) measured 1.59
beats/s from 19 beats at 357 Hz Q 0.65. The expected missing `/off/index.json` warning did not
show in the captured output or logs of the explicit `VOICES=off` renders.

`node tools/check-layout.mjs` compiles the
default layout (or a scene's: `node tools/check-layout.mjs <scene pack id>`, and the same for
the signals check below; or the `layout` a module exports: `node tools/check-layout.mjs
generators/narrow-test-line.mjs`) and fails if any track end is left open or nearly meets another,
if there is a gauge fault (a narrow-only piece in track that carries standard gauge, or a changer
without the right gauge on a side: a `FAULT:` line each), or
if two tracks that are not one junction come within 3.4 m of each other at one height
(`fouling` in `tools/scene-layout.mjs`: a line can close perfectly and still lie across
another, where no signal protects it and trains pass through each other; the steelworks'
first outer line did). Run it after
changing `src/pieces.js` or a layout, together with `node tools/check-signals.mjs`, which fails
if a signal post, gantry leg or ground disc stands within 2.3 m of any track. `tools/page-eval.sh '<query>'
<script.js>` runs a script inside the loaded game and prints what it returns (`game.run(seconds)`
there runs the trains, crane, shed and yard on, as `?warp=` does; `game.clashes`): use it to check
anything the state of a still cannot say. `tools/check-alone.sh` checks that a vehicle whose
pack says it does not couple is left alone: not booked by the yard, nothing in tow, a hard hit
on a cut still an accident, and `?consist=` leaving it out (or leaving the wagons out behind
it); it prints one PASS or FAIL line per case.

`tools/couple-checks/*.js` are scripts for `tools/page-eval.sh` that work wagons on plain track, on the
coupling test line, by the player's levers and buttons (`helper.mjs` is shared by them): `tools/page-eval.sh
'scene=scene-couple-test&stand=mid,20' tools/couple-checks/couple.js` backs an engine to the two wagons in the
siding, presses Couple and draws them out. It returns `ok`, `failed` (what went wrong, in words), the button's
words, how many vehicles the train has and how many it picked up, and the meetings. `haul.js` (same address, with
`PAGE_EVAL_TIMEOUT=300000`) picks up those two and a third that changes gauge, hauls them over the changer and sets
them down on four rails with the desk's button: it returns `ok`, `failed`, the four vehicles' `gauges` before they were set down, how many
vehicles are left in the train and how many are in the `cut`, and the meetings. `yard.js` (`PAGE_EVAL_TIMEOUT=600000
tools/page-eval.sh 'scene=scene-couple-test&stand=west,-60' tools/couple-checks/yard.js`) fetches the yard's three wagons, sets
them down on the main line, picks them up again and pushes them back into their siding, all by the desk's buttons, looking from 500 m off as the yard takes them and then from close to (they must be drawn in full): it returns
`ok`, `failed`, how many `wagons` and from which `road`, how many cuts the yard and the line have at the end (1, and the scene's
own 2), and the meetings. `danger.js` (`PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'trains=2&crane=off&yard=off'
tools/couple-checks/danger.js`, the first world) takes a train past a signal at danger on to the one ahead, gently and then too
hard: it returns `ok`, `failed`, whose train it was `heldBy`, `gentle` (`kind`, `gapM`), `hard` (`kind`, the names of those
`off` the rails, `speed`) and `clashes`, which is not 0 (buffer to buffer, two trains stand on one piece of track). `found.js` (address `'scene=scene-couple-test&stand=mid,20'`) takes the camera to the
hidden wagon, which finds nothing, then backs a driven train towards it: it returns `ok`, `failed`, `byCamera` (must be false),
`foundAtM` and how many cuts are `shown`. `halcyon.js` (`PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh
'scene=scene-thornfield&found=none' tools/couple-checks/halcyon.js`) does the same for Brass Halcyon, the train driving past on
the road beside its siding: it returns `ok`, `failed`, the `engine`'s name, `byCamera`, `cameraM`, `startM`, `foundAtM` and
the `note`. Run all six after changing
`src/wagons.js` or `src/couple.js`, and `yard.js` after `src/shunt.js` too.

`tools/shed-checks/*.js` are scripts for `tools/page-eval.sh` that work trains over Thornfield's
turntable, one scenario each, and return `ok` and what they saw: `PAGE_EVAL_TIMEOUT=600000
tools/page-eval.sh 'scene=scene-thornfield&trains=2' tools/shed-checks/cross.js` (`helper.mjs` is
shared by them). Run them after changing `src/yard.js` or how trains ask for blocks: every baseline
item runs with `yard=off`. `tests/through.test.mjs` has some of the cases with nothing drawn. `picked.js` puts two wagons
behind an engine off shed as the line couples them, and returns `home`, at how many steps of 30 s it made for the shed (must be
0), and `again`, whether it does once they are gone.
`tools/page-eval.sh 'scene=scene-thornfield&found=none&card=1' tools/card-checks/card.js` works the engine
card: turning it over, the sliders, the name, every train of the same engine taking the change, and Esc.
`tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/card-checks/collection.js` works the collection
(the Cards button): the grid, a card opened large, Esc, an engine found while it is open (by a train
stood near it), and that nothing in the
page tells of an engine still hidden or how many there are. Run it with `&yard=off` as well: most engines are then
on no train. `tools/card-checks/marks.js` checks the seal of an engine that can be improved, the line for what one has
earned, and an engine only seen. It is run four times, as `tools/page-eval.sh
'scene=scene-thornfield&cards=train-loco-atomic<one of these>' tools/card-checks/marks.js`, with `&found=none`,
`&improve=train-loco-atomic:can`, `&improve=train-loco-atomic:done` and `&seen=train-loco-gyro`; it tells from the
address which case it has, and fails on any other. Allow each a minute.

The gauge test line (`generators/narrow-test-line.mjs`, made the scene pack `scene-narrow-test`, in no list of
worlds: `?scene=scene-narrow-test`) is one of the two narrow lines there are. After changing `src/gauge.js` run
`node --test tests/gauge.test.mjs` (the compiler, routes, the changer, the drawing, the tunnel bores),
`node tools/check-layout.mjs generators/narrow-test-line.mjs`, `node tools/check-signals.mjs scene-narrow-test`,
`node generators/train-loco-gyro.mjs` (it takes `SLIDE_M` from there; its pack must come out unchanged unless the
slide was meant to change) and the baseline, which shows that standard track is as it was. After changing the test
line run `node generators/scene-narrow-test.mjs`: a test compares the pack with the line.

The mine test line (`generators/mine-test-line.mjs`, made the scene pack `scene-mine-test`, in no list of worlds:
`?scene=scene-mine-test`) is a second one, with a hill marked as a mine. `tests/mine.test.mjs` covers it;
`node tools/check-layout.mjs generators/mine-test-line.mjs` checks the line. After changing the line or its
land run `node generators/scene-mine-test.mjs`: a test compares the pack with them.
After changing `src/mine.js`, `src/mine-look.js`, `src/tunnel.js` or the test line, run `tests/mine.test.mjs` and
`tests/gauge.test.mjs`, each capped (above: "A failing test must not take the machine with it"), and take these stills, each `scene=scene-mine-test&time=12&step=0` and
opened: `stand=j1,-10&cam=cab` (the chamber: both roads open, a bay each side); `at=canary,0,0,2.5,0,0`
(the first cavern, looking in); `at=ore,0,2.5,3,90,0` (the ore cavern across); `at=lost,0,0,2.5,0,0`
(a gallery and its timbering); `at=mouth,-25,0,3,0,0` (the mouth from outside: rock wall, timber frame, the
way in open); `at=j2,24,0,2.5,180,0` (back at the junction: the nose of rock between the roads); and one with
`track=brick`. Say what stands where, and whether a hole shows grass, sky or the underside of the hill. By day the
mine is black but for its lamps and the beam (add `lit=1` to read the rock). For Brass Halcyon's room on the curve,
`stand=j2,-23&lit=1` with `at=j1,14,0,2.6,0,0` and `at=j1,39,0,2.6,180,0`.

`node tools/run-world.mjs <scene pack id|default> <seconds> [trains]` runs the trains with nothing
drawn (hundreds of times as fast as life) and prints clashes, calls at each stop by service
and derailments as JSON; it fails if two trains ever stood on one piece of track (which is all
it can see: it does not notice trains passing through each other on tracks that cross, so
it proves nothing without the layout check above). It has no
breakdown crane, engine shed or land. Otherwise verify visually:

```
tools/shot.sh <name> 'cam=side&warp=30'     # needs the dev server on :8123
```

This saves `scratch/shots/<name>.png` (the 3D view alone) and `<name>.page.png` (the whole page,
with buttons and the driver's desk) after everything has loaded, and prints the train's state
(position, speed, status, how many wheelsets are spinning). `warp=<seconds>` runs the simulation
ahead first (`WAIT=600 tools/shot.sh ...` waits five minutes for the frame, for a long warp in a grown world; the state's `clashes` must be 0 and `clashed` says who first stood on whose track). Look at the image; do not report a visual change as working without doing so.
Screenshots are stills: say so when motion or interaction has not been watched.

Two shots of unchanged code differ because the world runs on by the wall clock until the frame
is saved. `?step=<seconds>` gives the simulation, the smoke and the cameras that many seconds
every frame in place of the time that passed (`?step=0` holds the world still after `?warp=`,
so the saved state is exactly what the warp left); `?od=1` starts the first train in overdrive,
for use with `?drive=`. `tools/baseline.sh record` records what the existing engines do in
`scratch/baseline/`: eleven shots (each its saved state and 3D view picture; the propeller trolley
under the player's hand, on auto and wrecked, the steam turbine express and the atomic engine
under the player's hand, are five of them), twelve solo sound renders and
four mixed renders, made with `SEED=7` (twenty-seven items in all: the trolley's drone in each of
its variants counts as a solo render). `tools/baseline.sh add-atomic` adds only the atomic engine's
four items to an existing record once, refusing a missing original or an existing destination
(including a dangling symlink) before capturing; every baseline render clears an inherited
`BLOW`, so a valve-open render cannot leak into the record or the check.
`PORT=8124 tools/baseline.sh check` makes the whole
set afresh in `scratch/baseline-now/` and compares each item, printing `PASS <name>` or
`FAIL <name>` with the difference: states with `node tools/same-state.mjs` (trains, points,
signals, clashes, position, speed, status, the lead vehicle's wheels, rods and trucks, its
machine (every state its drive steps) and its moving parts, and its
place in the camera's view), pictures with
`uv run tools/same-picture.py` (the share of pixels allowed is in `scratch/baseline/most.txt`,
1e-5), and sounds with `uv run tools/same-sound.py`. Every picture item must show the engine:
the state's `view` (distance from the camera, centre on screen x and y from 0 to 1, and whether
it is in front) must be in front, between 0.1 and 0.9 on both axes and within 80 m, and
`tools/baseline.sh record` refuses a picture item that is not. In the baseline picture
`atomic-drive` the front third of the engine stands behind Ashby Vale's station building.
Sound is not compared byte for byte: when the set had eight renders, rounding in Chrome's
offline render moved 1 to 215 samples out of 264,600 or more by one step (1/32767) in four of
the eight renders, scattered (a past observation made on that eight-render set, not a
description of the present twenty-seven items), so a sound passes when it has the same length
and format, no sample differs by more than one step and at most 0.5% of samples differ at all, and the peaks saved before
normalising agree within 0.1%.
Every item must PASS; run it at the end of every task that changes `src/`.

`tools/shot.sh` and `tools/voice-render.sh` use the server on `$PORT` if set (a worktree runs
its own: `node serve.mjs 8124`).

Sound cannot be heard by an agent, but it can be measured. After changing how exhaust, whistle
or hiss is made, render it and measure it with the tool that measured the recordings:

```
tools/voice-render.sh train-loco-saddle exhaust 1.61      # engine, part, speed m/s; prints whose voice and the --scale
uv run tools/measure_voice.py scratch/voices/train-loco-saddle-exhaust.wav --part exhaust \
    --compare voices/gwr-2251-3205.json --scale 1.2162     # the entry's numbers beside ours
```

It reports differences and judges nothing: no tolerance has been agreed. Say that it was
measured, not heard.

The picture on an engine's card (`packs/<id>/portrait.png`) is made from the pack's own model, at one
angle and in one light for every engine:

```
PORT=8124 tools/portrait.sh train-loco-saddle     # one or more pack ids, or `all`: every engine in the roster
```

Run it after every change to an engine's model, and look at the picture: the whole engine, its front
towards you, metal lit, the ground clear. It notes the model's sha256 in `tools/portraits.json`, and
`tests/portraits.test.mjs` fails when a pack's model is not the one its portrait was made from. Change
the angle or the light (`tools/portrait.html`) for all of them or none, and make them all again. Every
engine in the roster has one. Harrow Vale's model is not in the repository, so where it is missing the
test cannot check its picture against it and `all` fails on that engine. Run over all twelve a second
time, every picture came out the same to the byte (2026-12-28).

WebGL works in headless Chrome here with `--use-angle=vulkan --enable-features=Vulkan`.
Do not use `--virtual-time-budget` for screenshots: model and texture loads do not finish under it.

