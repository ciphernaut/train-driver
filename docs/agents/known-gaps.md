# Known gaps
Moved from AGENTS.md on 2026-12-26. Read this before working on known gaps, limits and unchecked things.

- Daylight (2026-12-25): seen in stills only at 13:00, 16:30, 19:30, 20:18, 20:36, 21:12,
  21:24 and 01:00 (the furnace bank, the cast house, Corvane Town, Ashby Vale). Nobody has
  watched the light change, the fires flicker or the lamps move from fire to fire. The scene's own small buildings (town, farms) and imported models keep dark
  windows, every lit window is lit alike and all night, smoke is not lit by fire, the sky
  photograph's clouds do not move and its own sun stays where it was photographed, the moon is a plain disc that is always full and the clouds only turn round the sky as one picture (both seen in stills, the drift not watched), and the cost of the three fire lamps has not been measured on a tablet.

- The steelworks (2026-12-25) has its plant, stops, wagons and small scenery (the town and
  the works' clutter seen in one still each; the quay wall and barges not seen at all; the
  slag tip seen from both sides with a train on it; the slag line's return seen in three stills with no train on it (its two river bridges, the south one tall over a gully between hills, and the join under the high line's arches); its ramps sway and stand on an earth bank (`src/bank.js`, its slope eases out at the toe and is coloured from the land's own at the foot to cinders at the shoulder, seen in one still; scenery is not kept off it, and
  the ground beside it is still dead level, so there is no fall in the land itself), and
  `stop-slag-bank` is a pack no layout uses now): seen in
  about twenty stills (the railway alone earlier; then the furnace bank from two sides, the
  power station, coke ovens, cast house, ore bunkers, ore mine, wharf, mills and halt, and the
  whole works from above) and run headless
  (8,000 s, eight trains, no clash, every service at each of its stops) and for 3,000 s in the
  browser. Nobody has ridden it. The high line and the works circuit have been run by the
  auto-driver with the points forced, alone: never by hand, and never meeting a signal at danger there. The high line does not yet pass over the furnaces themselves,
  the hot-metal train has the imported works tank "Brindle" (`train-loco-works-tank`, rigged by `tools/rig-saddle-tank.py`: seen in three stills, its rods in place in two close ones, never watched turning, its rod travel not checked by numbers, its cylinders are inclined but the engine slides the crosshead level (a few centimetres out at the ends of the stroke), and it has the plain voice because the one measured engine's drivers are too unlike), no plant's moving part or smoke has been watched
  moving (stills only; one faint puff seen), nothing in a stop pack moves (the stop contract
  has no moving parts), the side camera on a train in the cast house stands inside the furnace
  bank, the coal pit, coke bunker, power stage, slag bank and melting shop stops have not been
  looked at closely, and the frame was heavy: 2.9 million triangles with the whole works in
  sight, 2.0 million of them trains. Now a generated vehicle more than 300 m from the camera is
  drawn from a lighter stand-in made when its pack loads (`standIn` in `src/train.js`,
  `?lod=off` for none; an imported, textured one is always drawn whole): 1.7 million in that
  view, seen in one still from far off; the change from one to the other has not been watched, hills stand
  where a works would have levelled them, and the wharf's road is 80 m from the water (a cinder yard now lies between it and the quay wall, seen in one still). Ashby Vale and
  the lines a grown world lays are still square to the compass.

- The bunkers on the steelworks' high line share one road, and stay so: the user said they unload
  quickly enough (2026-12-26). The pits have a road each.

- Choosing a world (2026-12-25): the panel seen in stills, and its buttons clicked by a script in
  headless Chrome (the choice stored, the page reloaded, a world that will not load forgotten). Only
  a pack that fails to load is caught: one that loads but whose layout does not compile stops the
  page, and does so again each time, until `?scene=scene-ashby-vale` and another choice.
- The settings panel (2026-12-26): Ashby Vale's trains and size fold away (`<details>`, open only in that world when something is chosen there); Sounds has a level for everything a train sounds (`sndEngine`, on each train's bus in `src/sound.js`; not applied to a render for measuring; set by script, not heard); Keys (the ? key, `?menu=keys`) and Credits (`?menu=credits`, read from `assets/CREDITS.md`) are pages of their own, opened from two buttons under Switches. Seen in three stills and clicked through by script; no link clicked.
- Controls (2026-12-25): the top bar is camera (a list drops from its name), train (a list
  with what each is doing), driver's desk and a gear; sound, steam, track look, engine card,
  scenery only, the 3D mouse and all the keys moved to the settings panel (gear or Esc;
  `?menu=cam|train|settings` opens one for a still). The free camera sprints (Shift held, X or
  the Sprint button to stay: `settings.sprint` times faster, and up to four times that by
  160 m up). Seen in three page stills; nothing clicked, dragged or flown by an agent. A 3D
  mouse's buttons (first sprints, second next camera) follow the published report layout and
  have never been tried on the device (the user has flown with the 3D mouse: "works wonderfully").
- The map and its teleporting, and the loading screen (stages with a bar, how long each took
  and a fact: `stage` and `fact` in `src/main.js`; `?hold=loading` keeps it up), have been seen
  in stills only (`?menu=map`, `?go=river`): nothing clicked by an agent. The map has no zoom,
  and labels can overlap. Painting the terrain is most of a grown world's load (11 s of 13 here).

- Rivers, depots and dry country in a grown world: seen in stills only (bridge from the side
  and along the track, river, dry halt, depot; worlds 1 and 3), and world 3 run headless and
  in the browser (six trains, 6,000 s, no clashes, 13 calls at the new depot). No still of a
  train on a bridge (the bridge itself seen in both track looks). A river follows the
  land up and down (the built-in hills have no valleys); its banks are now drawn finely over the coarse ground (`riverBanks` in `src/world.js`: the
  10 m mesh is held 1.3 m low beside a river and a band of true ground laid over it, so the water's edge is smooth; seen in three stills; a lake's shore is drawn the same way in rings round its outline, seen in two stills at Thornfield); dry ground is flat colour; the brick station and depot stand in the desert too;
  not every seed gets a depot (it needs a straight of 84 pieces) or a river.
- A grown world (`?world=`): seeds 1, 2 and 3 run headless (four and six trains, up to 8,000
  simulated seconds, no two trains on one piece of track, trains calling at the halts, yard
  trips and the crane's errand working) and seen in six stills. Nobody has ridden round one.
  It takes about half as long again to load. The new line turns only through square corners,
  has no points, loops, goods traffic or rivers, the halts all use the one station pack, and
  with `?scene=none` a tunnel's roof is a different green from the land.
- Landform: one hill with a cutting and a tunnel, seen in stills only (mouth, inside from the
  cab, a train coming out; both track looks). Nobody has watched a train run through, or the
  camera change as it goes in and out. Smoke rises through the roof, the tunnel is no darker
  than its soot-coloured lining makes it, and there are no embankments.
- The narrow bore (2026-12-28) has been seen in stills only, of the test line's one tunnel. It is sized
  for Brass Halcyon, with about 0.35 m over its chimney and lantern: anything much taller needs a higher crown. Nothing
  makes a join where a bore changes size inside a tunnel (narrow-only track running on from four rails), or
  where a narrow and a standard track share one (their roofs would not meet): no layout has either. A
  portal's piers run straight 4.6 m into the bore, so a mouth on a radius-36 curve would put them up to
  1 m into it; and a portal's walls are as wide as ever (some 33 m each side under a 30 m hill), whatever
  track lies beside, so a hill has to be sited to keep them clear (the test scene's is, and a test says so).
- Engine steam (safety valves lifting, drain cocks at starting; `?blow=1` starts with the
  valves lifting) has been seen in stills only. The safety valves now also lift for the atomic
  pile's excess and vent dropped pile steam, each independent of the boiler's own pressure and
  tested headless (with the auto-driver's one-second minimum and brake guard). Radium Queen's
  pack and roster are in the tree (Task 7); `queen-first` was her first cold side still; later
  stills, scripted driving and measurements are under Radium Queen below; nobody has watched her
  moving, driven her by hand or ridden her. A lever's
  third pull giving points back to the trains has not been exercised; trailing through points set against a train has been run headless.

- Radium Queen (`train-loco-atomic`, "Radium Queen", 2026-12-26): an invented engine and name
  with facts of her own, no `kinId` or voice pin. Standing of the figures: 7,000 hp normal
  output and 720,000 lb combined are published secondary accounts of the 1954 University of
  Utah X-12 proposal (Atomic Skies, "To Peoria by Atom", and Ron Miller, Gizmodo, read
  2026-12-26; the original feasibility report could not be verified), converted and rounded to
  5,220 kW and 326.5 t; the 400 kN starting effort is estimated; the 150 km/h service speed and
  23 m over buffers are rigged for play (the proposal's 160 ft would overhang the 27.6 m table);
  no X-12 attribution is claimed. Pack: 23 m over the ends, 3.042 m wide, 4.533 m high as built
  (4.566 m with control rods raised, still under the 4.6 m brief), 67,396 triangles, 5
  materials, 4,336,928 bytes (about 4.3 MB); ten wheelsets, four rods all on `wheelset_5`
  (0.9 m = `facts.driverMm / 2000`), `control_rods` slide 0.6 m by `rods`, `governor` spin 120 a
  minute by `pile`, two outlets (`safety` and `wisp`) and nine glows (`port_1`..`port_8` green
  `#14b84c` with 0.9 m halo, `fins` `#902411` above 0.6 no halo). The generator's clearance
  proof measured 0.176 m minimum on all eight traversals on both R144 (needs ≥ 0.15 m) and R104
  (needs ≥ 0.05 m), with no intersection, and maximum pin-to-rod errors under 0.00013 mm;
  `node generators/train-loco-atomic.mjs` regenerated the whole pack byte for byte (git status
  packs clean), and `tests/atomic.test.mjs` passes through the real manifest and GLB. Beyond
  300 m the lighter stand-in, if shown, has no glow, halo or machine motion.
- Radium Queen stills (2026-12-26): all fifteen Task 9 views were seen by the orchestrator (plus
  `queen-brick-close`, a closer brick-track view because the two planned brick stills are too
  far off to show the track); the fifteen are `queen-a`, `queen-b`, `queen-brick-a`,
  `queen-brick-b`, `queen-roof-a`, `queen-roof-b`, `queen-gear-a`, `queen-gear-b`,
  `queen-prow`, `queen-cold`, `queen-hot`, `queen-night`, `queen-lift`, `queen-card` and
  `queen-off`, each with the base query
  `loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&step=0.05` plus its plan suffix.
  `queen-hot` with the plan's query put the side camera inside Ashby Vale's station building;
  the orchestrator retook it with
  `cam=side&pan=0,8,0.65&time=20.6&drive=1&warp=30&frames=40` (state 79 km/h, pile 0.9305, rods
  1.0, view 22.7 m, x 0.47, y 0.59). In `queen-prow` the engine is small (cylinders and leading
  truck hard to make out; seen close in earlier stills of the pack); the governor's change of
  position between `queen-roof-a` and `queen-roof-b` cannot be made out by eye at that size
  (the states say it turned, phase 6.074 vs 2.295). Stills are stills: nobody has watched the
  Queen move. In the baseline picture `atomic-drive` the front third of the engine stands
  behind Ashby Vale's station building. The green leak round the Queen's ports is invented. Its
  soft sprites light nothing.
- Radium Queen driving and controls (scripted in headless Chrome with `tools/page-eval.sh` and
  in Node; nobody has driven her by hand or ridden her): from the default loaded start (four
  teak coaches, 160 t behind, 113.4 m) under manual full regulator, first crossings of 20, 60,
  100, 140 and 150 km/h at 15.75, 32.70, 58.20, 100.70 and 115.40 s; at 30, 60 and 120 s
  54.166, 102.180 and 152.067 km/h (s 910.428 m and pile 0.993262 at 60 s); at 400 s 153.963
  km/h at s 15,054.43 m, on the fast branch or held main, neither derailing; light (no coaches,
  23 m) reached 100 km/h in 42.25 s and 154.617 km/h at 400 s on the rails. In overdrive the
  first wreck was 89.80 s at s 2820.17 m on R160R fast and 89.75 s at s 2817.36 m on R144R held
  main (both in the plan's acceptance windows). Shut at 60 s without brake: pile 0.773553,
  0.602444, 0.365401, 0.299165, 0.134423 and speed 107.183, 110.669, 114.659, 115.496, 116.345
  km/h at +5, +10, +20, +24, +40 s; pile lift 23.90 s (60.05–83.95 s), off at +24 s, ordinary
  boiler lifting again at +38.30 s and open at +40 s; the safety outlet fired 383 jets at
  16.025/s during the pile lift, none in the gap, 44 while the boiler blew, and the wisp went
  on; pressure was logged separately. Shut and full-braked at 60 s she stopped 33.75 s later at
  s 1404.1849 m and held exact 10 s. Heated 36 s at full brake (pile 0.950213), then shut,
  reversed and released the brake in one frame: s and speed stayed exactly put, pile dropped
  to 0, vent 2.400426 s with a jet then silence by 5 s, and opening in reverse moved 1.180 m
  backwards in 5 s. Handovers at 54 km/h with the incoming desk shut dropped 0.917915 to
  0.001501 (manual→auto, vent 2.335830 s) and 0.918256 to 0 (auto→manual, vent 2.336513 s),
  each with a safety jet; a hot stationary train shut with the brake released and no direction
  change did not start. In a 600 s normal-fleet browser run (auto, crane and yard on) she made
  calls at Ashby Vale and Thornfield, reached s 5152.618, with zero clashes and no derailment;
  all eight port glows read 0.9002 with fins 0.7504 in a hot interval, and a quiet cruise had
  the desk reading 0 with `machine.rods` 0.962 and control rods 0.600 × 0.962 = 0.577 m. The
  card and voice selectors were exercised by script (`try=atomic:bell,prop:rasp` as the variants then were, the three
  `data-set` selects, choosing low and reloading without `try=`, restoring the profile), and
  the card's per-field min/max and As built restored 5220/400/150/326.5 with facts and drive
  kept; the 16 card-corner sweeps are in Node tests.
- Radium Queen automatic pile lift (measured in Node on the default line, 3,000 s, two trains,
  seeded as `runWorld`, in `tests/atomic.test.mjs`): the auto policy is a provisional choice
  (`AUTO_PILE_MODE = 'b'` in `src/drive.js`: ordinary pile target, valves lift only with both
  brake readings zero and for at least one second) the user has still to confirm. Passenger:
  8 pile lifts for 69.00 s, 2.30% share (11.25 s once and 8.25 s seven times, last starting
  2,990.65 s; peak pile 0.978243; median cruising pile 0.338448; over the fins' 0.6 for
  1,203.25 s), union 7.16% (44 starts); the ordinary boiler lifted in addition 36 times for
  145.80 s, 4.86% (all 4.05 s); Ashby Belle's boiler 36 times for 145.80 s, 4.86%. Light: 2
  pile lifts for 26.70 s, 0.89% (both 13.35 s, starting 756.55 and 2,232.45 s; peak pile
  0.993929; median cruising 0.274958; over fins 1,218.45 s), union 4.40% (28 starts); boiler 26
  times for 105.30 s, 3.51%; Ashby Belle light boiler 25 times for 101.25 s, 3.375%. No
  completed automatic pile lift was shorter than 1 s, every auto lift began with both brake
  readings zero, and the Queen's pile share is far under her boiler's. The ordinary boiler's
  lifts are independent of the pile's, and the auto-driver still uses the piston law.
- Radium Queen sound (measured, not heard by an agent): pulse, low and bell drone renders peaked
  raw 0.1276, 0.1179 and 0.1229 with 8 of 8 harmonic lines each within 0.0 dB of plan
  (55/110/165/220 and 58/116/174/232 Hz; 43/86/129/172 and 47/94/141/188; 68/136/204/272 and
  73/146/219/292); idle 0.0255 (0.1998 of full); `atomic:nope` and `VOICES=off` pulse were
  identical to pulse (0 of 264,600 samples differ); lift peaked 0.287 raw, last-2 s RMS 0.078095
  against 0.051219 (ratio 1.5247) and +101.88 dB in 600–2,400 Hz; mix was stereo with
  `rodRadiusM` 0.9; the borrowed exhaust (GWR 2251 No. 3205 at 168 Hz, muffled to 134.4 Hz)
  measured 1.59 beats/s from 18 beats, fitted band 128 Hz Q 2.68 against the entry's 134 Hz
  (-4.5%), and the plain exhaust 1.59 beats/s from 19 beats at 357 Hz. The user heard the hum
  once, on a laptop (2026-12-26): none of the first three hums was perceivable there (measured on the renders: 72% of the
  energy of `pulse` and of `bell`, now `hum`, and 91% of a `low` since dropped, lies under 100 Hz,
  and nothing over 400 Hz); the same throb an octave up (`mid`, 110 and 113 Hz) was, and is now
  the default, with `pulse` and `hum` kept beside it by the user's wish. `mid` itself has not
  been rendered and measured against its plan with `tools/check-drone.mjs`, and the baseline's
  `atomic-mix` item (which plays the default) must be recorded again at the next record: remove
  the eight `atomic-*` files from `scratch/baseline` and run `tools/baseline.sh add-atomic`. The valves' roar and the muffled beats have not been commented on by
  ear, and nobody has compared them on other speakers.
- Radium Queen review findings still open (measured through a real Train in Node, 2026-12-26):
  a hot pile out-pulls the full brake on a light Radium Queen at low speed: the pile's pull
  ignores the brake (400 kN on 326.5 t is 1.225 m/s² at full pile, the full brake about 1.11).
  Light, with the pile hot at the start, the regulator shut and the full brake on (1/60 s steps): from 3 m/s the speed first rose to 3.11 m/s and she stood
  after 13.5 s; from 10 m/s she ran 164 m (45 m with a cold pile); from 26 m/s 515 m (300 m
  cold). With four coaches the brake wins. So a light Queen must be shut off well before a
  yard; whether the brake should cut the pile's steam is undecided. Taking the Queen from the
  auto-driver at speed with O or the faster key hands her over at the auto-driver's shown
  regulator, about 0 at a steady speed, so the pile is dropped (to 0.02 in one trial).
  The faster key then opens the regulator by 0.2 a press and the pile heats again on its 12 s
  time constant; O leaves the regulator where it was, so with it shut the pile stays cold, and
  overdrive has no power, until the player opens it. The turbine does
  the same with its steam.
- Still to do: `safetyOpen` is undefined until a train's first update (every reader takes that
  as false); `Sky.trainLamps` makes a new Set and closure every frame while a halo exists; the
  pile modes 'a' and 'c' and `disposeVehicle` are used by tests only.
- Scenery is drawn in 400 m patches with far trees as lighter stand-ins (`?hide=scenery,track,terrain,trains,stops,signals,yard`
  and the `render` figures in `tools/shot.sh`'s state measure it): 1.8 million triangles a
  frame in the chase view in headless Chrome, not measured on a tablet.

- Sound is synthesised and has only been checked by level meter, spectrogram and measurement
  against the catalogue: no agent can hear it. Tuning by ear is the user's. A train that leaves
  the line (an engine going off shed) now falls silent: its gains fade out and its drone stops
  with it (`voices` teardown in `src/sound.js`). Ambient sound is wind, birdsong (in and near woods only), and
  lake water with ducks (an invented quack nobody has heard); no station, village or crane
  sounds. The user found birds everywhere and a constant hiss "a bit much" (2026-12-25): the
  settings panel now has levels for birds, water, wind and an engine's running hiss
  (`sndBirds`, `sndWater`, `sndWind`, `sndHiss` in `src/settings.js`; wind and hiss default to 40%).
  A works' plant sounds too (2026-12-26; `_works` in `src/sound.js`, `"sound"` on a scene's `packs`
  entry, level `sndWorks`, 50%): the furnaces and melting shop roar, the mills clatter, the power
  station hums. Invented and heard by nobody: rendered offline in the page and its level measured
  only (roar about 17 dB over the wind at the furnaces, nothing 600 m away). The slag tip, the coke
  ovens and the pits are silent. Recordings may only be played if CC0 or CC-BY (see Hard rules).
  The steam turbine's drone (each of its three variants) has been rendered and measured against
  its plan (`tools/check-drone.mjs`, `tools/voice-render.sh`), and an unknown variant falls back
  to `whine` (`tools/same-sound.py`); it was measured, not heard. The rods' clank is scheduled
  and tested in Node (its count, timing and level by `rodClank`), but has not been rendered alone
  or measured, and nobody has heard it.
- The catalogue of voices has one measured entry (GWR 2251 No. 3205: exhaust and whistle, no
  hiss), so every engine with facts borrows it and they differ only by retuning; the crane has
  the plain voice. The Copper Kestrel's whistle is the Milwaukee Road 6-chime, calculated from
  its chamber lengths: the notes only (by the chart's own untested rule, perhaps a semitone
  out), six equal strengths that are a guess, the plain whistle's opening and breath, and no
  proof that the class A carried it. The user heard it and preferred it (2026-12-25). Nobody has listened to it: `?voices=off` is there so the user can hear it against the
  plain voice. A measured exhaust is made as loud as the plain one by noise
  power, which the ear may not agree with (this one is a single low band). The measuring tool
  reads the sharpness of a weak band on a stronger band's skirt up to half as sharp again as it
  is, cannot show a dip in a spectrum, and wants eight clear beats. The smoke still puffs four
  to a turn whatever the cylinders, and the Garratt's second unit's drift is invented, not measured.
  So is the gallop at speed: no entry holds how unequal a real engine's beats are when running
  fast, because no recording of one at speed has been measured. The user has heard the exhaust
  on the Ashby Belle from the cab (2026-12-25): good slow, and good at 75 km/h with the gallop
  and the rumble halved. Rail joints are still faint: the user wants more of them at some stage.
- The propeller trolley (`train-loco-prop`, 4.8 m long, 55,812 triangles): seen in stills only and
  nothing driven by hand. Flat out from the default start it reaches the fast line and stays on,
  but from other starting places, and anywhere in a grown world, it can meet an R144 corner at
  tipping speed (wanted: `memory/accidents-wanted.md`). The margins are thin — it settles at
  138.5 km/h and tips at 137.1 on an R144 — so changing its figures on the card changes where it
  comes off. It has no exhaust smoke and the propeller has no blur at speed. Old engines still
  roll at a stand with the brake full on down a slope: only an engine with a `drive` is held
  (`brakeHolds` in `src/drive.js`), kept that way on purpose so that nothing old changes. Its drone
  (`src/voices.js`: putter, drone, rasp) has been rendered and measured against its plan
  (`tools/check-drone.mjs`, within 3 dB) but nobody has heard it; `putter` is the default only
  until the user chooses (`?try=prop:<variant>`, shared with the whistle listening test), and its
  horn is the plain steam whistle. Trains running by themselves are driven by the piston law.
  Its drone reads `revs` only (not the draught), and beyond 300 m its lighter stand-in shows the
  propeller still: a stand-in does not animate machine parts. With
  `?scene=scene-steelworks&loco=train-loco-prop` the first named train becomes the trolley: it
  runs alone as a light engine and does not work its `ore` round (the layout's other ore train
  still does; run once in the browser, 900 s: no clash, the trolley at 8,322 m, not derailed). The stills (side, front quarter and close, both track looks, the card, a wreck in the field)
  show the blades at different angles from frame to frame — the propeller gathering speed from a
  stand (revs 0.49 to 0.69), not at idle; nobody has watched it turn.
  At full revs the propeller turns exactly a quarter turn a frame at 60 frames a second (900 a
  minute), so two blades are expected to look like a still cross, not a spin: wanted next, a
  blur at speed. The cab view shows the track ahead and nothing of the trolley, no propeller
  in front of the seat. `tools/check-alone.sh` checks that it is left alone in the yard and in
  `?consist=`.

- The steam turbine express (`train-loco-turbine`, "Spindle"): seen in stills only, nothing driven by hand. Its voice was measured against its plan (`tools/check-drone.mjs`), not heard, and `whine` is the default only until the user chooses; the rod clank's level and tone are invented and unmeasured; its whistle and standing hiss are the plain ones. Where a stand-in is used beyond 300 m it animates nothing: the fans, drum and rods stand still there. The exhaust trunk shows an open gap between engine and tender on straight track (the engine cannot bend a hose); the boiler bands are open rings. Whine pitch levels off above its own top speed in overdrive, while the fans keep following the draught. The auto-driver drives it by the piston law, so watched running by itself it starts as briskly as any engine. Its effort, top speed and tender weight are estimates, and the law's shape is rigged for play; as built it stayed on both tested running routes without overdrive. The reverse turbine's pull stops at 30 km/h, in overdrive too; with the card's figures dragged to extremes (very light, very strong) a single step can carry the speed far past the limit where pull stops, since only pull is limited, not speed (a card set to 20 km/h, 1 t and the most pull reached 109.6 km/h in one 0.05 s step of a warp). A wreck off the main line in overdrive can lie hidden in the hillside from the chase view (seen in the still `spin-od-main`). The plume is one grey whatever the fire; the gush comes whenever a piston engine's drain cocks would open. The light-engine performance table was worked out in Node; the close views use `n=0`.
- A locomotive and its tender are one pack; tender, bogies, trailing axles and a Garratt's
  engine units swing as "trucks".
- Thornfield has a steam hammer of 1907 (a museum's scan, CC0, enlarged; `still: true` in the scene generator's `packs`: a textured model whose size is read from its manifest) at the east end of the village by the viaduct, seen in one still from a distance; it does not move.
- Thornfield's six stationary engines (four generated, two imported prop packs) and their
  pipes, leaks and chimney smoke have been seen in stills and pairs of stills only. The
  generated engines' linkages are faked with spin, rock and slide; they make no sound.
- Scenery comes from a scene pack, which can also sink lakes and plant forests, but the hills
  themselves are still the engine's built-in ones. Photo-to-scenery is not started. The default
  scene draws about 1.2 million scenery triangles (the user found it looks good on a tablet).
- Points have blades, check rails and a lamp but no modelled frog (the inner rails just cross).
  Crossings are not in the piece table.
- Trains collide only when the player has passed a signal at danger (`meet` in `src/wagons.js`); otherwise a driven
  train is braked at red. Breakdown (2026-12-27): the crane reaches the farthest wrecks tried in
  just over three minutes (184 s). Where there is no track beside the wreck it comes up behind
  the train, 14 m from the last vehicle but a train's length (83 and 147 m measured) from the
  engine that is off; it never sets back out of the works, though one wreck tried lay 244 m
  behind it and 5.4 km ahead. The rocket: the flame is two plain cones seen in two stills by day
  (not in motion, not at night, and it lights nothing); its sound is one burst at the lighting,
  which stays where it was lit, invented, neither heard nor measured, and has no level of its
  own. The same-track approach was not seen in a still, only the abeam one; the gang walking
  forward is a status and a wait, nothing drawn. The desk's "Back on
  the rails" button and the I key were worked by script only.
- Engines on shed for the player (2026-12-26): the train list shows the engines on shed after the
  trains; picking one has the shed turn it out next (`call` in `src/yard.js`; the shed sends one by itself at a time, the player may ask for more: both out and home by script; asking drops a move the shed had not begun, one begun is finished to clear the table, and the engine asked for says whose turn it waits on ("next off shed, once Gadfly is clear of the turntable")
  ), the cameras follow it, and the player's hand does nothing until it is off the table.
  Under the player's hand it goes where the points lie (`toShed` acts for the auto-driver only);
  given back, it goes home. A layout's `yard.spares: 'all'` stands every kind of engine no train
  has on shed, if it fits the table (the third world: Brindle, Gadfly and Spindle). Worked by
  script in the browser (called, out, driven 4.7 km, given back, home; no clash); nothing clicked.
- The first world's engine shed, beyond the works (layout key `yard`, `?yard=off`): its two roads join the
  outer line on R104 curves (the user allowed tight radii in low-speed areas), and about every
  two minutes a spare engine is turned, runs a lap of the outer line as a light engine (one more
  train until it is back) and goes on shed again. The table and shed roads have no blocks or
  signals, the shed (not the player) drives an engine while it is on them, only single
  engines that fit the 27.6 m table use it, and the pit is painted on level ground. Run
  headless (16 trips) and seen in stills only.
- Thornfield's turntable as a through road (2026-12-27): worked by script in the browser only
  (`tools/shed-checks/`: over it at rest; held at the disc during a move; 235 m of train held with
  another behind; stood on it for a minute; past the disc into the pit and cleared by the crane, with a
  train and with an engine off shed; an engine called, a train let go of, an engine coming home, each
  while a train crosses; an engine off shed in the player's hand taken over it and given back; wagons
  coupled in Sedgeby yard drawn over it and pushed on to it; an auto-driven train keeping off it with
  the points thrown for it) and in stills (a train on the table, the disc at danger, the wreck);
  nothing driven or clicked by hand, nor watched moving. A long train held at the disc stands with
  its tail on the south line, and what follows waits behind it. A driven train that has been given
  the road on shed (from about 150 m off) stops the shed's work for as long as it stands. Wagons pushed
  ahead of an engine hold no block, so the disc stops the engine and not them: with the table turned
  away they stop dead at the pit's edge, half a metre short, and the engine runs on into them until it
  is held itself (11.7 m into two wagons, by script), and they stay so. At the loop's 10 mph
  the wreck lies on the ground at the pit's edge with its nose over it; one going fast enough for a
  vehicle's middle to pass the edge tips in, one end on the floor (`wreckInPit` in `src/shed-look.js`;
  seen in stills with one short engine), and may lie through the table's deck. The crane comes
  on to the road on shed behind the wreck (or stands abeam of a long one on the south line) however
  the points were left, keeps clear of it once it is back on the rails, and leaves over the table
  after it. It does not run over the table to a wreck: one on the road off shed it works on
  from the south line, near the points where the loop comes back; one that lies wholly near
  the table there (a light engine, 20 m from the line; by script) it never reaches, going round the line until
  that rights itself after ten minutes, though its status says he is coming. Working near those points the crane
  stands or passes within 2 m of a wreck that fouls the south line there (1.6 m between middles, by
  script): on its errand it may enter the wreck's sections, here as at any points on any line. A train that backs towards a table turned away
  has no signal behind it: at the pit's edge it stops dead, or above 4 m/s comes off the rails
  there, as at any end of a line (`Train.update`; not run), where the crane may not reach it (above). A shed engine that the player
  takes past the disc at danger and gives back while still rolling can fall into the pit under the
  auto-driver (accepted: it follows from the player's act). Every baseline item of the first world
  runs with `yard=off`, so the baseline does not prove the shed, there or here.
- The whole engine shed checked at the end of the work, merged with the new breakdowns (2026-12-27):
  `npm run test:all` (477 Node, 35 Python), the layout and signal checks (the turntable's disc 2.9 m
  from track), `run-world` on Thornfield for 3,000 s (no clash; it runs no shed), all of
  `tools/shed-checks/`, 3,000 s in the browser with the shed working (Thornfield 3 off shed and 3
  home, Ashby Vale 7 and 6, one still out; no clash, no wreck) and the baseline against a record made
  from `master` (27 of 27). Faults found on the way and fixed: points changed while an engine leaving
  shed was wholly on the table stranded it; an engine given back past the middle of the table was
  refused the road to back up by a train at the disc; the crane ran through a train it had just set
  back on the rails while that waited for the table (`tests/through.test.mjs` has all three). The last
  is put right at the shed only: elsewhere the crane, let into a wreck's section, still has no
  signal between it and that train if it stands at a red afterwards. The scripts throw points and
  drive trains; no lever or button was clicked, and nothing was watched moving.
- Thornfield's engine shed as drawn (2026-12-27, `src/shed-look.js`): the turntable's pit is truly
  sunk, 2.1 m, with the land cut away over it in the land's shader (`pit` of a clearing in
  `src/world.js`; the mesh is whole, and `ground.at` still gives the level of the yard there, so a
  camera does not go down into it; a wreck does, by `settle` in `src/train.js`). The inspection pits and the ash pit are not: dark
  strips between raised stone edges. Everything was seen in stills only (by day at 11:00, at night at
  23:00), nothing watched moving: not the table turning in its pit, nor dusk. As everywhere, the sun's shadows
  reach only 90 m round the train the player is with, so away from it the shed casts none. Seen from
  inside at night the panes glow as they do from outside. Smoke goes through the roof, not out by the
  vents. The first world's shed and the tables the player turns keep the painted pit. From the apron,
  engines under the roof are seen nose or tail on, their length only through arches, windows and
  rooflights. A doorway narrows under its arch: 5.2 m over the rail holds for 2.05 m either side of
  its middle.
- Sedgeby yard's sidings are open at both ends (2026-12-26; `shunt.far` names the points of a
  second ladder, the first one's mirror image, gathering them into a headshunt 55 m long; the
  sidings between are cut to measure with `SX<hundredths of a stud>` straights, invented in
  `src/pieces.js`). A road is then the siding as far as 16 m short of the far points (`open`),
  the pilot works from the near end as before, and a driven engine that runs through the empty
  road can come back on to wagons from the far side: with the reverser back, P sets the points
  behind the tail (`nextPoints`). By script in the browser: through the empty road, back on to
  a cut, coupled, drawn out, propelled into the empty road and set down; headless 8,000 s with
  six exchanges, no clash. Seen in one still; never driven by hand. Ashby yard is as it was.
  The headshunt no longer ends at buffers: it runs on through points of its own into the south
  line and the north line (see `docs/agents/track.md`), and a road is a siding all the same. Wagons coupled
  from the far side face the other way from the engine (`way` on a cut in `src/shunt.js`): they
  went the wrong way until that was added, found by script. The pilot gives way to the player
  (2026-12-26, after the user could not couple): wagons it only meant to sort couple to a driven
  engine that buffers up to them (its job is dropped); those it is moving, or fetching for a goods
  train that stands waiting, do not, and the status line says so. A Couple button (and Y) appears
  when wagons stand within 30 m ahead of or behind a driven engine on its own road at under
  4 m/s: the yard draws the engine up at walking pace and couples (`near`, `couple` in
  `src/shunt.js`); the status line says "Coupled: 3 wagons" or "Too fast to couple". A crossover
  joins the north line to the yard's north-east corner (`yardNorth`, `yardNE`; `shunt.join`
  names points met heel first inside a yard that are no far ladder): a northbound engine runs
  past it, and backs in with P. The points button says where named ways lead (a layout's `ways`:
  "out to the south line"), and `lie` sets how points lie before any train has set them; an
  engine that came in from the north line still finds `yardSouth` lying that way behind it, since
  it set them itself. By script in the browser: Couple on each of the four roads with wagons
  from the south end, out to the south line with them; an engine backed in at the north-east
  corner on to wagons; nine exchanges with goods trains in 4,000 s, no clash. The crossover seen
  in one still; the button not seen, nothing clicked or driven by hand. Backing (2026-12-26, after the
  user could not back Spindle in and could not tell what the engine was looking at): an engine
  called off shed had no `steam` in its machine, so the turbine gave no pull under the player's
  hand at all (`stepMachine`, `dropStored` in `src/drive.js` now start a missing state at 0); P
  throws the next points the other way from how the train would take them on the first press,
  then back, then auto (as a lever does); with the reverser back the desk says "Gear: REVERSE"
  in red, the bar's button "In reverse", the points line "Points behind: …", and the repeater
  (dashed) shows the road behind: green "behind: clear", or red and how far the tail may go.
  Sedgeby yard's own points have levers (`shunt.levers` in a layout; a lever is locked while
  yard stock stands on its points). The north line now passes 48 m east of the south line at
  the works (`EAST.works` 168): at 37 m it ran through the works' building. By script in the
  browser: Spindle on the north line, R, P once, backed through `yardNorth` into the yard; the
  works seen from above in one still, the yard's levers in one from far off; the desk in
  reverse not seen, nothing clicked or driven by hand. Not done: the shed
  turning an engine out facing the other way (the user wants it).
- Ashby yard: the exchange with goods trains has been run headless (two goods trains, 14,000
  simulated seconds, four runs, 11 exchanges each, nothing overlapping) and seen in two stills;
  a driven train coupling, setting down and crashing there has been run headless only, never
  by hand. The pilot still moves a cut by standing buffer to buffer with it, and cannot be
  followed or driven. Wagons in tow go wherever the train goes, the main line too, where they
  hold no block: at points each cut takes the leg the train's own route runs over (`towedBy`, read by `_pick` in `src/train.js`; `meet` in `src/shunt.js` lays a cut's way again when it differs) and is carried exactly as far as the train went each frame (2026-12-26, after the user's wagons went up the high line while the engine took the level way, a third cut would not stay on, and a gap opened behind the tender: cuts used to choose for themselves at points and step themselves by the train's speed). By script in the browser: three cuts coupled in turn, 1.9 km backed and 1.8 km forward through seventeen sets of points, never more than 0.6 m apart; not driven by hand. A train left in a siding under the auto-driver stands at the buffers for good
  and keeps the pilot from working until someone drives it out. Trains only collide in the
  yard, and only a driven one with something else.
- A train the player backs asks for the blocks behind its tail and is braked short of one another
  train holds (`_behind` in `src/train.js`; status "held: a train behind"); run headless only
  (`tests/routes.test.mjs`), never by hand. Points behind are taken together with the section beyond
  them, so an engine backing out of a siding waits in it for the line to clear; going forward
  again it looks at the road afresh (it does not run back in). It is not protected on yard track,
  which has no blocks, and the auto-driver never backs.
- Full-size 20 m coaches still swing noticeably on the R144 corners (41 m radius at game scale).
- `train-br01` and `train-cc0-transit-01` are rigid imports with no trucks or exhaust.
- `train-loco-soviet` (CC-BY, 18 MB, 227 thousand triangles) is a 2-8-8 with no tender. Its
  roster figures come from the 2-8-4 Soviet class IS. All nine axles spin, the pony and
  four-axle trailing frame swing, and the rods, crossheads and valve gear move. Only the rear
  coupling span was modelled, repeated forward by `tools/rig-soviet.mjs`. Rod travel checked numerically.
  Triangle-to-triangle gaps to the body sampled through the swing in both directions on R144
  and R104 reached a minimum of 185 mm for the frame including its shortened centre bearing
  and 157 mm for the wheels. Seen in stills only (both track looks and a curve).
- The slag pots tip at the steelworks' slag tip only (seen in two stills mid-tip, not watched moving): the stream is a plain glowing cone to the lip of the bank; from there what is poured runs on down the face as a glowing ribbon laid on the stop's own model (`_runDown` in `src/train.js`: found by dropping lines on the model, so any tip's face will do), creeps to the foot and cools away in 40 s (seen in three stills, day and dark, not watched moving; a flat ribbon of one colour, and it leaves nothing behind); nothing is heard, and the pots fill again at the cast house with nothing shown.
- The saddle tank runs at the same cruising speed as the express engines (no per-locomotive top speed).
- The user ran it on a tablet on 2026-12-24 and said it looks good; no frame rate was measured.
- `train-br01` (CC-BY, 29 MB) and `train-cc0-transit-01` are early import tests, not defaults.
- The pictures of the imported engines (2026-12-28), beside our own: the works tank's smokebox and
  wheels come out as polished metal, black with white streaks, not the flat paint of ours; Harrow Vale
  is as dark as Ashby Belle or a little darker, its black boiler and tender showing little detail at
  card size, and it carries the number 01 118 that the model came with. The works tank's cab windows
  come out as flat near-white discs. The published copy has Harrow
  Vale's picture but still not its model.
- The engine card (2026-12-28): seen in stills at 1280 by 720 and 1024 by 768 (front, back, over the
  driver's desk, an engine with no card of its own) and worked by a script (`tools/card-checks/card.js`);
  not touched on a tablet, and not watched turning over. Its lettering is whichever of its list of fonts the
  machine has (URW Gothic here), so names and lines may break elsewhere on another. Over the desk at
  1280 by 720 its buttons are below the fold, and the card has to be scrolled to reach them. The yard
  pilot never takes a card's figures: `stand()` in `src/shunt.js` makes it with no `engine` at all, so it
  runs on the default figures.
- The collection of cards (2026-12-28): worked by a script (`tools/card-checks/collection.js`) and seen in stills
  at 1280 by 720, 1024 by 768 and 800 by 1280. Scrolling the grid by touch has not been tried on a tablet, and
  nothing was tapped by hand. Where the bottom bar takes two lines it lies over the panel's lower edge, as it does
  over the map's. The top bar keeps its buttons to one line at 1024 wide; the free camera's two more
  buttons, or a longer name given to an engine, still make it two, and the panel then covers the second. (At
  1010 px wide and under the panel starts below a second line; seen at 960.) At 1366 px wide in the Free view
  the top bar is one line with about 45 px to spare (still `bar-1366-free`, Ashby Vale). Above 1180 px a long
  note in the status line still wraps status, speed and gear to a second line, under any open panel (the
  Cards button took 80 px of the bar; how wide a note fitted before it was not measured). At 1180 px wide
  and under, the status line has its own line at 64 px, so a note in it (such as "You have found Brass
  Halcyon…", up for 14 s) is hidden behind the settings panel (right-aligned, like the status), and behind
  the collection while it is open above 1010 px; the new card still appears. Read from the styles, not measured.
- The seal and the earned line (2026-12-28): no engine carries the seal, and nothing marks one seen, until the first
  mission: nothing in the game calls `markSeen` or `setImprovement` yet. Only Radium Queen has an `improvement` in the
  roster. Drawn and checked through `?improve=` and `?seen=` only (`tools/card-checks/marks.js`, and stills at 1280 by
  720 and 1024 by 768). The seal covers the lower part of the Queen's tender, on the small card its wheels and more; the
  small seal's words are set at 7.5 px, readable in a still at 1024 by 768 and not tried on a tablet. A mark made while a card
  is on screen is not drawn there by itself: the mission has to call `cards.refresh()` (and `card.show`) in `src/main.js` too. The card type "Air" has no engine yet.
- The pictures over the card's rays (2026-12-28, all twelve, in one still at card size and one small): all stand clear
  of the rays. The weakest are Brass Halcyon, whose warm cream and brass are nearest the orange (its
  thin guard at the front is nearly lost when small), Copper Kestrel's boiler for the same reason, Gadfly's propeller
  ring, thin when small, and Ashby Belle and Harrow Vale, whose black boilers read as outline more than detail.


- Semaphores (2026-12-27): seen in stills (a post, a bracket, a bridge, a disc, a board, the desk) and their arms counted moving by a script; not watched by a person. No white sighting boards behind arms, no signal box, no shunting discs inside yards (yard track is unsignalled), nothing marks the end of a speed limit, and a board does not bind a driven train (the curve does). The speed boards' look (cut-out numerals, yellow) is from memory of LNER and later British practice, not looked up: no page found said. A bracket can stand right beside a bridge where one signal is just out of line with its neighbours.

- Finding Brass Halcyon and Amnesia (2026-12-27): by script in the page (hidden from the list; found by a driven train coming within 40 m, and not by the camera (2026-12-28, `tools/couple-checks/halcyon.js`); kept; driven off south at 4 m/s; with `found` set it stands on shed; Amnesia with the question answered no and yes, storage emptied, nothing stored after, the trains standing still), and the car seen at the foundry by day and at 23:00. Not done by hand: the note on finding it, the Amnesia button and its page as drawn, "Start new game", and turning the found car out of the shed. Found by coming within 40 m, even with a wall between.
- Finding (2026-12-28):
  - An engine or a wagon is found through walls and hills: the test is distance alone, from the middle of a vehicle to the middle of another.
  - A hidden engine holds the section it stands in, so its signal is red, and a train of the player's held there is told whose it is (`held at a red signal: Brass Halcyon has the line ahead`) before it has been found. It was so before this change. (Plans 6 and 10 hide engines too.)
  - A train left standing in the player's hand finds what comes within 40 m of it with nobody at the regulator: only handing it back to its driver stops that.
  - Standing wagons are on no map and in no list, hidden or not: `hidden` on a cut changes only `wagons.shown()` (Plan 7 puts the flask wagon on the map).
- The engine collection's record (2026-12-28): what is kept as found, met and improved is checked by `tests/settings.test.mjs`. Amnesia and "Start new game" were worked by a script with the game in a frame of another page: twelve cards and a seal before, eleven and none after. The "Back to defaults" button has not been clicked.
- Driving lamps (2026-12-29): see the 14 packs in `engines.md`. Old Samson, Brindle and
  the placeholder tank engine have no driving lamps. The built-in box vehicles have
  none either. Harrow Vale's model is git-ignored, so its lamps require the local model.
  Checked at 22:00 in stills from front three-quarters and the desk. No motion or
  flicker watched, no tablet timing.
  Five spots serve the followed and passing trains (two in *one beam*). They light surfaces without shadows or a cone in
  the air. The tail and the temporary lamp on a propelled wagon use fixed heights at the ends
  over buffers.
  In 22:00 stills on an R144 curve, all three glows sat on Mammoth’s front glasses
  and the overlapping beams lit the rails and the verge from the desk. The distant
  stand-in shows the truck and its lamps straight.
  In 22:00 Thornfield stills with Ashby Belle followed, Mammoth showed a white light at
  800 m, her own pool at 300 m, and distinct lamps at 150, 100 and 60 m. At 300 m
  Kestrel’s arcs were brighter than Cinder’s oil lamps. The stand-in was active at
  both longer distances. A change of beam between passing trains was tested in Node.
  In the same world at 22:00 the waiting park and foundry engines showed unlit glass.
  Opening Kestrel’s regulator lit her cab and both arcs. On shed, Spindle’s windows were
  lit (material check), her lamps dark until selected, then lighting the turntable road.
  The roundhouse lights still fall on the engines. These were scripted stills.
  All 11 daytime pictures differed from the saved reference on the CPU (0.028–0.241%
  of pixels beyond tolerance). Rendering the same views from 5a20a89 on that CPU gave
  pixel-identical pictures to this change in all 11. States and 16 sound checks passed.
  Thornfield at 23:00, Ashby Belle's cab held still, 300 frame intervals after 30 warm-up
  frames per run (2026-12-29, headless Chrome, CPU rendering, frame limit and GPU vsync
  disabled). Three visible spots gave a median of 30.45 ms and a mean of 739.66 ms.
  Five gave 30.00 ms and 1066.43 ms. Three actually shone in both runs. This measures
  the extra shader lights at zero intensity in that view. These were not the old 16.7 ms
  refresh-capped results. Long stalls dominated elapsed time and other CPU work varied
  (including tests during the five-spot run). The difference cannot isolate the cost of
  two lights or predict performance on a GPU. The tail lamp's glow sits on the end plane of the
  last vehicle and was not looked at from behind.

- The gyroscope drive and seats (2026-12-27): the law is tested in Node. Its three voices have been neither heard nor measured. A pack's `seats` are recorded and checked but nothing sits in them.
- Passing a signal at danger (2026-12-27): checked by script in the page only (held 335 m behind a standing train and told whose; passed at 6.7 m/s; off the rails on reaching it; and, with the train ahead moving off, free again and then held at the next red). Tests: `tests/wagons.test.mjs`. The desk's button and its wording not seen, no key pressed by hand. Met at 4 m/s or less nobody is harmed, above it both come off. Points set against a train passing at danger were not tried, and backing past a train behind has no such leave.
- Thornfield's disused line and the rebuilt Garrow Foundry (2026-12-27): driven by script only (Copper Kestrel right through at 4 m/s, into siding A to the buffers, and off the rails at 9.4 m/s; 1,200 s of the timetable with no clash), and seen in stills from the rails and the air. Nobody has driven it by hand, backed into siding B, watched the lurching ride move, or seen it at dark. The abandoned wagon and the dead engine are part of the foundry's model: they cannot be coupled to or moved (real wagons can be coupled: `src/wagons.js`). No points are seized, nothing lives there, and old track sounds as any other does (a change of sound wants variants to hear: `memory/sound-by-ear.md`). A gantry still spans the three roads at the south end, black as a new one, with relic arms on it. No footpath leads there.
- Thornfield's new scenery (2026-12-27): the market street, Hollin Mill, Garrow Foundry and the old warehouses (prop packs `plant-market-street`, `plant-cotton-mill`, `plant-derelict-works`, `plant-derelict-warehouses`, by Astra and subagents), ten small props and the gates were each seen in one or two stills from the air or the path; nobody has walked round them, the mill's flywheel and smoke were not watched, and the small ruins other than the engine house (seen far off) were not looked at. No footpath leads to the four big sites yet, and no road. The ground's grain (a noise tile in the terrain's shader) was seen in one still; no frame rate was taken with it.

- Gauge (2026-12-27): a player who takes a train over from the auto-driver keeps the route it had
  planned, as in every world: with the lever already thrown to a leg the train has no rails for, it
  runs through to the other leg with the lever still against it. The breakdown crane's search for a
  way (`_seek` in `src/train.js`) takes its vehicles as they are set now, and does not carry a
  change over a changer (the crane cannot change). One refused vehicle leaves out its whole train,
  and a refused yard pilot all its yard's wagons. A train put down, or coupled, with vehicles on
  tracks of different gauges is brought to a stand before any of them leaves its rails, but it may
  be stopped sooner than it need be: its route ends with the piece its front is on. Wagons in tow in
  a shunting yard (`src/shunt.js`) are trains of their own, so they keep to their rails but do not
  hold back the engine drawing them, which would run on without them (from the code, not run: no
  yard has track of another gauge). A wreck lying partly on narrow-only track is left out of the
  crane's queue even when it blocks the crane's road to another wreck (from the code, not run). The
  desk's own figures (`lineLimit`) do not warn of a changer's speed. One pack changes gauge, Brass Halcyon (2026-12-28):
  seen in stills only, on each gauge, half-way over the changer, on an `NR36` curve and after dark, with the wheels
  on the rails in each; it has been driven by script, not by hand. Its guide wheels
  stand on the body, which is rigid: on an `NR36` curve the ones at each end hang about 0.2 m to the outside of the rails.
  The stand-in drawn beyond
  300 m keeps its wheels at standard gauge. A pack for a vehicle that is narrow only is not provided for
  (`gaugesM` must name both gauges), nor one with rods that changes gauge. For a pack
  that changes gauge `generators/pack.mjs` does not check the room for wheels and gauge parts to travel, the heights over
  the changer's bars and check rails, that a guide wheel is clear of the rail top, that the shaft reaches both hubs, that a
  sliding arm has something to slide in, or that no spoke or hub was left in the axle's mesh: the instructions ask the
  author to. The changer's guides go in with the wheels, over the narrow rail, so a vehicle that keeps its wheels at
  narrow gauge and runs right through one (four-rail track beyond it) is drawn through them (from the figures; no such vehicle yet). Each stretch of narrow-only track
  (its own points and both their roads with it, and its own crossings; a standard line crossing it is a block of its own) is one section with no signal (2026-12-28): a
  second train is held before it while another has it, however long it is, so two trains cannot be in one mine
  together. It follows that an engine left standing on narrow-only track keeps every other out of the whole stretch
  (the mission's air engine must be found on four-rail track, or be kept out of this), that a standing train whose
  points are set towards the stretch within the 150 m it asks for ahead has it though it is not in it (as with any
  block), and that two trains let in from the two ends of a stretch with two mouths stop facing each other until one
  backs (as on standard single track). Two changes to backing under the player's hand, on standard track too: a
  block backed right through is given up once the whole train is through it (before, every block backed through was
  kept until the train next went forward), and a train that is backing asks for nothing ahead and hands back what it
  had asked for (before, it went on asking for 150 m of the road it was leaving, so a train backed out of a siding
  or a mine still held it). Not with wagons coupled to it (`tows`, kept on the train by `src/shunt.js`): then it asks
  ahead as it does going forward, since wagons hold no block of their own and that is all that keeps another train
  out of wagons in front of the engine. So with wagons neither change holds in effect: each block the engine backs
  out of is asked for again as a block ahead, and nothing asked for is dropped while it backs (Ashby Vale, 2 km
  backed with wagons in front: twelve blocks held, one beginning 1.7 km ahead). An engine that brings wagons out of
  a road backwards, the mine too, has it still however far it backs, until it goes forward (or its way is laid
  afresh: points changed, the regulator wide open) or sets the wagons down. As before this work. Checked in Node (the test line; 700 m backed over six standard blocks) and by the shed
  scripts; not driven by hand.
  Narrow and four-rail track has been seen in stills only, of the test line.
- Narrow gauge, seen in stills only: the wheels' sliding has not been watched, nor a train crossing the changer.
- Mixed points are drawn simply: only a gauge that goes both ways has blades and check rails, one that goes a single
  way runs through unbroken, rails of different gauges just cross, and nothing has a frog.
- The radius-36 pieces (`NR36`, `NSW36`) are invented: the maker's dimensions were not found.
- There is no narrow turntable: `TT96` and the shed's table (`src/table.js`, `src/yard.js`) have standard rails only.
- No world has narrow track yet: the two test lines (`?scene=scene-narrow-test` and `?scene=scene-mine-test`, in no list) are the only places to run it.
- The test scene's tunnel: Brass Halcyon passes 0.27 m clear of a portal's wall, which stands about 1.75 m from the
  centre line of the narrow road outside the near mouth, some 37 m along it from the fork (`tests/gauge.test.mjs`
  asks for 0.25 m).
- A camera is let stand within 3 m of the track and under 6 m in a tunnel (`_aboveGround` in `src/cameras.js`),
  figures that go with the standard bore and were not changed for the narrow one (2.25 m to the wall, 5.4 m to the crown):
  in a narrow bore it can be 0.75 m into the wall at rail level, outside the arch anywhere above the springing
  (about 1.8 m outside at the upper corner) and up to 0.6 m over the crown. The standard bore's upper corners are
  outside its arch too, by about 0.6 m. From the figures; not looked at. They still hold for a plain tunnel; a mine has its own rule (next).
- The camera views in a mine (stills and a probe in Node; none of it watched moving):
  - Eight views show the same thing there, the train coming on from 9 m ahead (from beyond its tail when it backs), and Rear lookout shows
    its tail from 9 m behind. The player's pan does nothing to them there, as in a tunnel, and Trackside does not stand beside the line underground.
    At the end of a road the camera stands at the buffers, nearer than 9 m (5 m before the engine's front in the test mine's ore cavern).
  - From ahead in the dark mine the engine is its lit windows and its lamp: its own beam does not light it, so its body is black unless the mine is lit
    or the ore is by.
  - A free camera flown more than a metre into the rock (or a metre under the floor, or two over the roof) jumps to the top of the hill.
    Nearer than that it stays, and sees through the rock into the gallery.
  - The views go by where the engine is, not its tail. Coming out engine first, Chase swings past the engine and then stands up over the hill, and
    Rear lookout jumps from the gallery to the hillside, some 12 m, and back down when the tail is clear: for 3 to 5 s at 3 m/s (the probe).
- A stretch of tunnel shorter than 2.5 m at a mouth (`src/tunnel.js`, older than the narrow bore) gets a second
  portal just inside the first: at each end of the test scene's tunnel and once in the steelworks (1.15 m apart),
  and six times at Thornfield (0.57 m).
- A striped flicker shows on Brass Halcyon's rear wall behind the platform (z-fighting or a shadow), seen in
  stills, older than the four-wheel rebuild, not looked into.
- A gauge changer's speed board is left out without notice where no clear spot is found for it: check
  `userData.boards` of `buildSignals` when a changer goes into a real world.
- At the test line's `fork`, with real track, a dropped branch sleeper leaves a bare stretch of about 1.3 m.
- The timbers of narrow points are carried past their short branch only where the next piece is entered at its end 0
  and is not itself points.
- `buildBlocks` (old behaviour) can leave a buffer piece without a block where the run laid with `at` that holds the start begins `BUF@b`:
  the walk from it goes nowhere. (A second such run, or a first run laid without `at`, has every piece in a block.)
- The auto-driver never reverses, and a lever thrown to a leg that ends in buffers does not send it there: it cannot
  bring a train back from a narrow road that ends in a buffer.
- Two old faults in how all track is drawn, found while drawing the gauges (2026-12-27) and left so that no
  world changed its look: the open blade of standard points lies 0.1 to 0.24 m outside its stock rail
  instead of 0.14 m inside it (`late` in `legParts`, `src/world.js`; points with narrow rails on
  either way are drawn right), and the bright tops of the rails face down, so they are never seen (`top` in `buildTrackMesh`).
- Left for the mine (begun by the whole-branch review of narrow gauge, 2026-12-28, and kept by the mine's plan to 2026-12-29; most say how it is known):
  - The mine has been seen in stills only, of the test line, and driven by script (Brass Halcyon to the ore cavern's buffers in the page, under 2.2 m/s),
    never by hand; nothing in it has been watched moving. What a tablet makes of its four lamps' lights and the one over the levers is not known.
  - A mine has no sound of its own: no echo, no closer ring of the exhaust; a train in one sounds as in the open (from the code: `src/sound.js` knows nothing of mines).
  - `?points=mine:branch&drive=0.25` does not take the test line's train into the mine: its route was planned on Auto before `?drive=` took it,
    and the auto-driver is not sent up a road that ends at buffers by a lever thrown by hand, so the route goes straight on to the exchange siding
    and is kept ("lever or no", `docs/agents/track.md`). A script calls `game.train.reroute()` first, as `?stand=` does (found 2026-12-29).
  - Speed boards in a mine stand where they would in the open, 3.1 m from the track, and nothing moves or hides them. In the
    mine test line there are two "10" boards inside: the one at the toe of `j1` stands in the left-hand lever bay, in the open and
    plainly read from the cab, right behind the lever; the one where the radius-36 curve begins past `j1` stands wholly in the
    rock (its middle 0.85 m in, its nearest edge 0.4 m) and is not seen from the gallery (stills and a probe). What a board should do there is not settled.
  - At points that lie across a mine's mouth, which the contract forbids and the console warns of, the portal's wall
    (`src/tunnel.js`) stands on one of the roads; the cave's own walls and timbers do not (tests).
  - The drawn mine (stills only, nothing watched moving; the test line only): the courses of the walls still show, though uneven, most of all
    in a cavern; pointed facets up to 2 m high still stand where a narrow gallery's roof meets its wall; the
    drawn roof stands over the one `field.roof` gives, by 0.4 m at the median, but up to 3.6 m under it at the ends of a cavern, where
    it comes down to the gallery's at a slant and the field steps (a probe: 1,438 places of 37,122 more than 0.05 m under), so a
    lamp or camera hung by the field alone could be in rock there (the views' eye, 3.1 m up on the track, is 2.4 m or more from the drawn roof and walls along every gallery and cavern: a probe); a
    sliver of rock narrower than a square of the grid (0.75 m) was looked at by a probe in one place only (no gap), and may have
    gaps elsewhere. Building the test mine takes 0.45 to 0.55 s in Node, and K, which makes the whole mine again, holds the page for about 0.6 s
    (0.03 to 0.07 s on the narrow test line, which has no mine; two presses each, by script). Pressed once in the page, dark, camera at `j1`
    (a script, 2026-12-29; not watched): one of each part again (cave, sets, fittings, bulbs, ore, halo, four lamp lights, two lever bulbs and the
    lever light), none left over in the scene, the same 2 of 10 lamps burning and the lever light at the same bulb. The old meshes are not
    disposed, as for the tunnels and track. If any mine was lit, every mine is lit again after K (`src/main.js`; one mine only so far).
  - The light in a mine goes by the camera alone. A train in a mine, watched from a camera outside it (a free camera over the
    hill), throws no beam by day (from the code).
  - How dark it is goes by the straight distance to the middle of the nearest mouth, not by the way there (within about 10 m of the
    mouth by no more than four times the distance in from its plane), so a gallery that comes back within 25 m of the mouth
    behind rock is lighter than it should be (from the code).
  - Two mouths that face the same way can make the dark step, where one joins or leaves at the edge of its reach (`depthAt` in
    `src/mine.js`; a probe found a step of up to 0.298, with mouths 8.65 m aside and 9 m on). A mine has one mouth.
  - A lit mine has four real lights however many lamps burn (`MINE_LAMPS`), so a lamp far from the camera is a bright bulb that lights
    nothing round it, and one may light up or go out in view, some 40 m off or more (from the code; nothing was watched moving). No rock stops a lamp's
    light: it shines into the next gallery too. Drawing a frame at `j2` in the test mine took 1.5 ms with the four and 1.3 ms
    without, and with the light over the levers too, 1.6 ms with the five and 1.4 ms without (medians of 300 each, on a
    clock that reads in tenths, on a GPU shared with other work, and no tablet's).
  - The glow of the first cavern's lamp is seen from outside only within about 8 degrees of the line of the mouth. Coming up
    to the mouth, between 55 and 35 m from the lamp, the halo rises from 5.5 m to its lamp and stands under it meanwhile (stills only).
    From inside it stays on its lamp, so with a lamp more than 35 m in from the mouth it would jump as the camera passes the mouth (from the code; the test mine's is 23 m in).
    "Inside" is one flag for every mine of the scene (`update` in `src/mine-look.js`), so from inside one mine another mine's halo rises to its lamp too, however far off (from the code; no scene has two mines).
  - The curtains at a mouth follow one road: at points among them they stand across the first leg only, and a lit cavern on the
    other leg is not known to them, so they stand at the mouth. From the code; the test line's end before its first points.
  - Smoke never goes darker than 0.3 (`smoke.uniforms.light` in `src/main.js`), so a smoking engine's puffs would show grey in a
    black mine (from the code, not looked at). For the plan that brings a smoking engine into the mine, the canary's.
    Smoke also rises through a mine's roof as through open air (`src/smoke.js` knows nothing of rock): above the hill it would rise out of the grass (from the code).
  - The map leaves an unlit mine's galleries undrawn (`hides` in `src/mine-look.js`), but a train in one is still drawn on it,
    so its dot and name show where a gallery goes while it is there, and so does the camera's wedge. A piece of track is left
    out or drawn whole, by its middle, so the line does not stop at just 25 m from the mouth (from the code).
  - The mine's name on the map covers the start of the lit maze: its place is at the mouth (a still, the test line).
  - No committed check covers the map's `repaint()` or the mine's entry on the map; only a page script in `scratch/` did.
  - Where a tunnel goes on from a mine's hill under another hill, `src/mine.js` ends the gallery in rock and says nothing (a test in Node, no such scene): keep a mine's track under its one hill.
  - Two mouths of one mine that face each other over an open gap of less than about 10 m: `src/mine.js` takes the road just inside each for the outside of the other, so rock stands across it (a gap of 2 m: from the mouth to 8 m in; a probe in Node), and says nothing. A mine has one mouth.
  - A point lever stands 2.7 m from the toe (`src/levers.js`), and a narrow bore's wall is 2.25 m from the track: in a
    narrow tunnel that is no mine the lever is inside the lining, unseen and not to be clicked. (A mine has a bay for it,
    so this no longer holds for points in a mine; it still does for points in a plain narrow tunnel.) From the code.
  - Only the lever nearest the camera in a mine has a real light over it (`lever-lamp`); the others show their bulb and
    the points' own lamp, two dots. The light passes through rock, as the lamps' does (from the code).
    The mine's four lamp lights and its lever light are counted by every lit material in a scene with a mine, wherever the camera
    is, a cost that matters when a mine goes into a big world on a tablet (from the code; measured in the test mine only).
    The lever itself is dim in the dark mine from close to: 17 of 255 at 6 m with its own light alone (at 12 m the engine's beam does most of the lighting).
    Seen with the whole junction in view, dark mine, free camera 12 m short of the toe and no train by (stills `t10-lever-j1`, `t10-lever-j2`, 2026-12-29): the lever reads
    plainly, black against its bay's rock, which its light warms; the points' lamp is the brightest thing there, a white ball in the black across the road;
    the bulb is a small dot (under the "10" board at `j1`, just over the points' lamp at `j2`); the two roads beyond the toe are not seen at all, so which
    way the points lie is read from the points' lamp alone until the engine's beam comes. In the brick look the toy lever's ball comes up to the bulb, which sits on it.
  - A click on a lever is not stopped by rock: from inside a mine any lever of that mine within the click's range, and any lever in the open, can be thrown through a wall (from the code).
  - The bulb over a lever hangs on nothing: no rod or bracket. At `j1` it is seen against the speed board behind it; at
    `j2`, with nothing behind, it is a dot in the air (stills only).
  - A lever in a mine has been thrown by a script (a made-up pointer), not by hand. P throws the points ahead wherever
    the camera is.
  - Points in a plain tunnel have no chamber (in a mine they have): each leg is lined as plain track, and one leg's lining comes within about
    0.65 m of the other leg's centre line (`beside` in `src/tunnel.js` knows a neighbour only from 2 m off). So on
    standard track too; no world has points in a tunnel.
  - A vehicle that changes gauge, placed on four-rail track, is set standard (`setFor` in `src/gauge.js`). A
    layout's `standing` wagons can say `gauge: 'narrow'`, but a train cannot: driven from there to narrow-only track with no changer between, it stops at the
    points. A layout must put a changer between where such an engine is found and any narrow-only track.
  - A train placed within 0.5 m of the end of its route is moved back, by up to 0.5 m, at its next update.
  - A yard's wagons in tow behind or before an engine hold no block (set down on the line and picked up again there they are
    part of the train, and hold its sections). Those in front of it stand in what it has asked for ahead (but the
    block its front has just backed out of is nobody's from the end of that step to its next, when it is asked for
    again: another train waiting for exactly that block could take it; not seen to happen). Those at its tail hold
    none either, and are covered only where they lie in what a backing engine asks for behind its own tail (40 m
    and more): in Ashby Vale they always did, in Thornfield another train ran through them (an engine pushing
    three wagons back: the down passenger train on the same track as the wagons, then both standing; so before
    this work too).
    Letting `_hold` take the blocks under the wagons was tried (2026-12-28) and is not enough: it takes a block
    another train has, and then `_behind` finds the block its own and no longer holds the engine. It needs the
    wagons counted in the train's length both ways (what `_signals` and `_behind` reach from), and a block under
    them taken only when free. The plan that put wagons on plain track (2026-12-29) left it so.
  - A found engine that is narrow-only has no shed to go to: a shed with `spares: 'all'` tries it at every start,
    and it is refused (`NoRails`, caught, a warning in the console).
  - A pack that is narrow-only (`gaugesM: [0.861]`) is refused by `generators/pack.mjs`, though the engine would
    run one; what such a pack's wheelsets and loading gauge must be is not settled.
  - If every train of a layout is refused its place, the plain stand-in engine is put at the layout's start
    (`src/main.js`), outside any catch: a layout whose start is on narrow-only track fails to load.
- Wagons standing on plain track (`src/wagons.js`):
  - What was checked (2026-12-29): tested in Node (`tests/couple.test.mjs`, `tests/wagons.test.mjs`) and worked by scripts on
    the test line, picking up and setting down (trains meeting trains also in the first world, finding also on Thornfield at
    the foundry; neither with wagons on plain track). Never driven by hand: the Y key not pressed, the buttons clicked only by
    script, nothing watched moving, nothing heard. No world of the three has wagons standing on plain track; the only way one
    comes to stand there is out of a yard.
  - Wagons met with the front on a running line shut the player's own train in: it couples only at its tail, and once a train
    (or the crane) has come up to the signal behind, backing is refused (`held: a train behind`) for good. Seen at Thornfield with
    wagons stood by script 45 m ahead (8 of 8, 2026-12-29) and in Node after a gentle stop, on the code before the crane's fix
    too. The way out is to take the train behind in hand and back it off, which gives only that much room. Not mended.
  - A short train wrecked wholly on points, with wagons in the section beyond, gets no crane: the crane from the toe asks for
    the points and that section together, and its gang does not walk. It rights itself at 600 s (35 s before the crane's fix).
    A mend was tried on a scratch copy only (`scratch/rereview-p2/cand/`, 2026-12-29), not put in.
  - On a running line they stop every train with its own driver behind them for good: nothing clears them but the
    player. The breakdown crane goes into no section with wagons in it either: it waits at the signal. Where they stand in the
    wreck's own section, or the one the crane would work from, its gang walks from there; wagons in a section before that hold
    it, and the wreck lies until it rights itself (600 s). Its work done, it waits at that signal until the player has
    fetched the wagons, and a later wreck whose road lies past them gets no crane till then.
  - On a single line, a train righted between the wagons and a crane come up facing it: the two stand at red, each waiting
    for the other, until the player takes the train in hand (Node, 2026-12-29; before that the crane ran through the train).
  - A train in the player's hand is let into a section that holds only wagons with nothing to slow it; the signal
    clears for it.
  - Coupling on plain track is at the tail only: wagons met with the front stop the train and nothing more. The user
    settled this on 2026-12-29: a turning loop in the mine was chosen over coupling at either end
    (`docs/superpowers/specs/2026-12-29-mine-loops-design.md`).
  - Wagons coupled from their far end are turned end for end in the train. Each stands exactly where it stood, so wagons
    that look the same from both ends show nothing; one that does not is seen to flip as it couples. (The flask wagon of
    Plan 7 should look the same from both ends.) No test has it that such a cut forgets the changers under it.
  - A jolt (between 2 and 4 m/s) looks and sounds like a quiet coupling: it is only told apart in the record.
  - A train off the rails after hitting wagons too hard waits for the crane, as any train; the wagons put themselves back
    after 90 s. Where there is no crane it lies 600 s, as ever.
  - Engines off an engine shed have no accidents (`accidents: false`, `addEngine` in `src/yard.js`; the breakdown crane
    has none either): in Thornfield one that meets standing wagons at 11.5 m/s couples to them and nothing comes off. It is
    the shed's own choice and was left. For Plan 9: its judgement of accidents would miss every meeting such an engine makes.
    Nor does anything come off when one of them passes a signal at danger and meets a train, and one run into by another
    train stays on.
  - A hard hit on a yard's wagons or on its pilot puts them off the rails as well as the train, and the yard stands for
    90 s (until 2026-12-28 the wagons stayed on). Anything else standing in the yard stays on if its accidents are off.
  - A train with its own driver that has buffered up to one standing past a signal at danger keeps pressing against it:
    it is stopped again every step, and goes on when the other draws away.
  - Running into a train after passing a signal at danger is the small kind of derailment for both, as it always was for
    the one; the notes said the grave kind until this was written. Which the user wants has not been asked.
  - A yard's wagons in tow are not looked at when trains meet (nor were they before): a train runs through those at the
    end that is met until it comes to the train itself. By reading, not run.
  - Two trains side by side at converging points are judged as on a crossing, by the middles of their vehicles coming within
    7 m. Where no two middles ever do, one runs beside and through the other with nothing told: at equal speeds
    staggered by about half a vehicle, with only the end vehicles overlapping, or when the other train is faster and draws
    away. Measured in Node over 184 runs (2026-12-29); the code before wagons stood on plain track missed the same cases.
  - With `?accidents=off` such a side-by-side meeting (and one across a crossing) is told to `onMeet` as an `accident`,
    though nothing comes off: whatever judges accidents by `onMeet` (Plan 9) must not count it.
  - `tools/shed-checks/home-behind.js` depends on timing (it takes whichever engine goes out first, by chance, and
    allows 75 s for it to arrive behind the train), so it can fail once and pass on a re-run.
  - A hard meeting of two trains has been made by tests in Node and by one script in the page
    (`tools/couple-checks/danger.js`); nobody has watched one.
  - While a train is drawn up to wagons (the Couple button, for 40 s at most) its brake is taken off at every step, so the
    player cannot stop it by the brake; if the 40 s run out it rolls on at walking pace until braked. The yard's draw-up
    has always been so.
  - Wagons in tow from a yard stay on the rails when their engine comes off after pushing them into standing wagons too hard.
  - The yard's wagons in tow at the front of an engine do not stop it picking up at its tail; in tow behind it, nothing is
    offered and nothing couples beyond them.
  - The edge of the yard has been driven by script only, on the test line, whose yard has no pilot; in Ashby and Sedgeby
    yards, with a pilot at work, it has not been driven.
  - Met at speed with accidents off (`?accidents=off`, or an engine off a shed), wagons jump as they couple: by 0.3 to 0.6 m at
    11.5 m/s and up to 1.15 m at 25 m/s, since `meet` in `src/wagons.js` closes a train up by half a metre at most.
  - Only wagons picked up on plain track can be set down there; the wagons a train came with cannot be uncoupled.
  - Wagons can be set down anywhere on a running line, and nothing warns the player that the trains behind will stand
    until they are fetched.
  - `stand` does not refuse a place where another cut stands already: a layout's mistake of that kind goes unseen. `adopt`
    called twice for one cut lists it twice, and `release` then leaves one behind; nothing calls it so.
  - A train handed back to its own driver with wagons already nearer than 10 m ahead: by reading it is given a red signal and
    stands; no test has it.
  - A yard can be emptied: wagons taken out and left on the line are the line's, and the pilot has nothing to sort until
    they are brought back.
  - A cut longer than 37 m brought back into a yard is left where it is by the pilot until a train fetches it; it cannot be
    parted (wagons are set down all together), so it fills its siding till then.
    If it is the first of the yard's cuts, the pilot standing clear of a driven train stands behind it (probed in Node,
    2026-12-29) and shuts it in from the root's side, as it always has the first cut. If every cut in the yard stands too near
    its points to leave the pilot room, it stands on the points all the same, and the player cannot throw them.
  - Refused with `the pilot is bringing wagons into that siding`, the player has to take the train out of the yard before the
    pilot goes on: it stands still while a driven train is there, so waiting in the yard changes nothing.
  - A cut pushed into a siding ahead of its engine is turned end for end as the yard takes it (each wagon where it stood):
    seen only on wagons that look different from their two ends.
  - A goods train the yard has booked, taken in hand by the player and given back to its driver with wagons it did not come
    with: those it picked up on the line are treated as its own, so the yard keeps up to three of them and a longer lot is
    parted; with wagons in tow from the yard it stands there, `exchanging wagons at…`, until the player sets them down.
    (Seen in a probe in Node, 2026-12-28.)
- A failed comparison in a test, of a train, a block, a piece of track or a model, once took all the machine's
  memory (see `docs/agents/checking.md`, "A failing test must not take the machine with it"). `tests/assert.mjs`
  now keeps both sides out of the error (anything of more than a thousand values, counted as Node would write them); `assert.ok` is Node's own, so do not give it a train for a message; an error of another kind that carries such a thing (a property of a thrown
  `Error`) is not guarded against.
