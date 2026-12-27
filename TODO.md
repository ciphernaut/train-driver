# TODO

Planned as sprints, in order. Each sprint ends with screenshots checked (`tools/shot.sh`) and a
local commit. Nothing here is an approved spec; details are settled at the start of each sprint.

## Sprint 1: Cameras and input

- [x] Add more follow camera modes, and the ability to pan around the train while it is running.
      Added Head-on, Rear lookout and Circling; every follow camera can be swung round the train
      by drag, pinch/scroll, WASD QE, gamepad or 3D mouse, and the cab view looks around.
      Checked in stills only: dragging and motion have not been watched by an agent
- [x] Add space mouse support. WebHID "Connect 3D mouse" drives Free, Orbit and every follow
      camera, and reconnects on later visits. Tried by the user on a 3Dconnexion device on
      2026-12-24: connects and "all seems right". It needs a secure context (localhost, https, or
      Chrome's insecure-origin flag) and, on Linux, a udev rule for the hidraw device.
      `/?puck=debug` shows the connection state and raw axes
- [ ] Sideways push on the 3D mouse strafes only in Free; in follow cameras it swings round the
      train, the same as twisting. Decide whether follow cameras should use it for something else

Done when: the new modes are in the camera list, the space mouse works in Orbit and Free, and the
user has tried it on real hardware (agents can only check stills and keyboard/gamepad paths).

## Sprint 2: Piece-based track with points

- [x] Replace the single closed loop in `src/world.js` with a line laid out from track pieces:
      straights, fixed-angle curves and points, joined into a network of sections
- [x] Add switch tracks (points), so the line can branch: two passing loops (Ashby Vale station,
      Millbrook Goods), with the route set by the train or by the player (P / Points button)
- [x] Make the train, stops, terrain clearing and cameras work on any section, not just distance
      `s` round one loop
- [x] Add LEGO train track support (L-gauge): the pieces follow
      https://l-gauge.org/wiki/index.php?title=Track_Geometry
- [x] Draw points properly: shared timbers, blades that move with the route, check rails.
      Still no modelled frog
- [x] Rail geometry: flat-bottom rail profile, ballast shoulders
- [x] Brick-look track option (asked for by the user): `?track=brick` or K
- [x] Wider invented curves and points (asked for by the user after seeing R120): R144 curve,
      SW120 and SW144 points with RS120/RS144 siding curves; the default line uses R144
- [ ] Not watched live by an agent: the train crossing points and the Points button. Checked
      from stills, the train's reported state and a 15-minute simulated run

L-gauge facts to build from (from that page): straight 16 studs; standard curve radius 40 studs,
22.5 degrees per piece (16 to a circle); wider curves R56 to R120 at 22.5 or 11.25 degrees; points
32 studs long with a 22.5 degree diverging route; 90 degree crossing 16 x 16 studs; parallel
tracks 16 studs apart; most pieces align to a 16-stud grid; gauge 5 studs.

Decided by the user (2026-12-24): the track is L-gauge based. Pieces are defined in studs with
true L-gauge geometry, and we are free to invent new pieces where the standard ones do not do the
job (for example wide curves so a long locomotive looks right; true R40 is about 11.5 m radius at
standard gauge). The pieces may later be exported and 3D printed, so:

- [x] Default to the wide third-party radii, which the user finds more realistic: R120 corners
      and R104 points. Looked up, not guessed: the wide points (Fx Bricks P40, maker-published;
      BrickTracks R104 by retailer and community figures) are 40 studs long with an R104
      diverging arc of atan(5/12) = 22.62 degrees ending 8 studs to the side; an 11.37 degree
      R104 "siding" curve plus one R104 brings the loop parallel exactly 16 studs away.
      No maker-published dimensions were found for an R120 switch (TrixBrix sells one)
- [x] Keep each piece's geometry exact and in studs (8 mm), separate from how the engine draws
      it; the engine scales studs to metres (5 studs = 1.435 m gauge, so 1 stud = 0.287 m)
- [ ] (standing rule, nothing invented yet) Invented pieces must still join up with standard ones: same gauge, ends that meet standard
      pieces, and layouts that close on the 16-stud grid where practical
- [x] Give every piece an id and its parameters (length, radius, angle, handedness) in one piece
      table, so an export-for-printing tool can be added later without reworking the layout format

Not in this sprint: the print export itself, rail profile and connector detail. No brick look,
studs on show, or branding in the game (original work only).

Done when: a layout is described as a list of pieces, the default line has working points, and a
train runs both routes and still calls at its stops.

## Sprint 3: Articulated locomotives

- [x] Let a pack hold parts that swing independently on curves ("trucks": bogies, trailing
      axle, tender), with the body carried on its driving axles or bogie centres. Contract 1.1
      in `generators/INSTRUCTIONS.md`; Pacific, coach and wagons regenerated by Astra
- [x] Exhaust: steam puffs from the chimney in time with the drivers (`src/smoke.js`)
- [ ] Look closely at the regenerated Pacific in motion: Astra changed frames, cylinders, steps,
      drawbar and tender front for clearance, and an agent has only checked stills
- [x] Sound (user, 2026-12-24: "i think you are right on sound"): synthesised in `src/sound.js`,
      exhaust beats timed to the drivers, hiss, rail joints, rumble, brake squeal, whistle (B),
      derailment crash, lever clunk; U or the Sound button mutes. Checked by level meter and
      spectrogram in headless Chrome only: nobody has listened to it yet
  - [ ] Tune by ear with the user; ambient sound; station, crane and coupling sounds
  - [ ] The user's two records ("Railroad: Sounds of a Vanishing Era", Audio Fidelity 1958, on
        archive.org; "Steam in the Sunshine State vol 1", not found online) are commercial
        recordings: usable as a reference for how things should sound, not as game assets
- [ ] Cylinder drain steam and safety valves are not done
- [x] Garratt locomotive: `train-loco-garratt`, an original 2-6-0+0-6-2 generated by Astra, with
      two engine units that swing as trucks and carry their own rods (`/?loco=train-loco-garratt&service=freight`)
- [x] Steampunk locomotive, without trailers: `train-loco-steampunk` ("Copper Kestrel"), an
      original 4-4-2 with tender generated by Astra from a description
      (`/?loco=train-loco-steampunk`). The Sketchfab "Steampunk Locomotive Animation" model
      first asked for is not downloadable and has no licence, so it could not be used
- [x] Valve gear moves (user saw the Pacific's eccentric rods hanging still): new `rocking` rod
      type; nothing may hang still in front of a turning wheel
- [ ] All three steam engines have been checked from stills at a few wheel angles only; the
      user should watch each run through a corner and say what looks wrong
- [ ] Choose which locomotive is the default (still the Pacific)

Done when: a Garratt and a steampunk locomotive run round curves with their units pivoting and
their wheels and rods moving.

## Later (asked for by the user, not scheduled)

- [ ] A credits screen in the game: the CC BY models (`assets/CREDITS.md`) are credited only in
      the repository, and CC BY wants the credit to reach whoever sees the work. Owed before
      the game is shown outside the house (`assets/SOURCING.md`)

- [x] (first cut: heights in the layout with `^`, brick viaducts, gravity; see AGENTS.md.
      2026-12-25: a scene's `terrain.hills` with a cutting and a tunnel through them, one hill
      beyond Ashby yard. Not yet: embankments, land that rises with the line)
      Inclines and fly-overs: track that climbs and crosses over other track. Today the whole
      line is level (`TRACK_Y` in `src/world.js`), pieces have no height, and the terrain,
      trucks and smoke all assume flat track
- [ ] Bogies "tend to float" (user, 2026-12-24, low priority: "don't stress too much about that
      right now"). Not investigated; likely the bogie frames sitting clear of the body or of the
      rails after Astra's clearance changes, or trucks never tilting

- [x] (user, 2026-12-24) "a second track so that when a driver decides to go full throttle, it
      shifts over to the extra rail": fast line past Thornfield with R600 points, taken at 95%
      regulator. Checked by simulated runs and stills; not driven by hand
  - [ ] Only one fast line; the corners (R144, about 33 km/h) still cap a fast run
- [x] (user, 2026-12-24) "the risk of a train accident could also be nice": derailment from
      overspeed on curves, with recovery. Stills only; the tumble has not been watched in motion
  - [ ] No collisions, no dust or sound, no breakdown crane drawn

- [x] (user, 2026-12-24) derail speeds about three times higher; the wreck ploughs straight on
      instead of following the corner; "an extra track all the way around so that the steam
      crane can come along to fix it"; the crane's "home at some siding with workshops".
      Outer line, works siding and crane logic done; rescue watched once in a live headless
      page with three trains running, otherwise simulated
  - [x] Works buildings: pack `stop-engine-works` from Astra (workshop, chimney, water tower,
        coaling stage, yard). Seen in stills
  - [x] Crane model: pack `train-crane-steam` (built in another session). Seen in two stills,
        berthed at the works and with its jib over a wreck
  - [ ] Workshops proper: sheds on several roads, and the turntable (below)
  - [ ] A wreck on the outer line is reached from the main line only if a crossover lies
        between the works and the wreck; otherwise the crane works from the signal behind it

- [x] (user, 2026-12-24) "some trackside switch points esp in lego mode, which can also lead to
      accidents": a lever beside every set of points, clicked or tapped to throw them; thrown
      under a moving train it derails it. Clicked in a live headless page; not tried by touch
  - [ ] Points set by hand never go back to "auto" from the lever (P or the Points button does)
  - [ ] Running through trailing points set the wrong way does nothing yet

- [x] (user, 2026-12-24) "all of our trains should also have names and default stats based on
      their real world counterparts (or equivalent), tweakable in game, and a cheeky overdrive":
      `src/roster.js` (names, real-class figures), engine card (G), overdrive (O). Tried in a
      live headless page; not by hand
  - [ ] Coaches and wagons have rough weights by kind, not names or figures of their own
  - [ ] No coal, water or boiler pressure: overdrive costs nothing but the risk of derailing

Asked for by the user on 2026-12-24, not started (their wording, then an agent's reading):

- [x] "a victorian village with steampunk trainstation": Thornfield has `stop-steampunk-station`
      (glass train shed over both tracks, clock tower) and a village of 27 props in the scene
      pack (shop street, market place, town hall, chapel, park, foundry, gas holder). Seen in
      stills only. Left over: setts are a flat grey close up; the paved patch is wider than
      the buildings; no people, no smoke from the foundry chimney, no village sounds.
- [x] "...and maybe have the rail fly over the
      village like a Berlin S bahn (and maybe cross a freight line too)": the high line. Goods
      trains climb out of the outer line, cross over both running lines beyond Thornfield
      station on a girder span and run through the village on brick arches. Seen in stills,
      and in a 4000 s simulation (six trips each by two goods trains, no clashes). Left over:
      passenger trains never use it, nothing stops on it, flat-coloured brickwork.
- [x] (step 1, 2026-12-25: `?world=<seed>` grows a bigger world round the home layout,
      `src/grow.js`: the line three to four times as long, with halts and hamlets, hills with
      tunnels and cuttings, woods and lakes; still one closed loop, built at load.)
  - [ ] Step 2, truly endless: line laid ahead of the train and taken up behind
  - [x] (2026-12-25) Rivers with iron truss bridges (`src/bridge.js`), goods depots on the
        outer line of the new country, and a patch of dry country from Astra's first kit
        (`kit-drylands`: cactus, rock, sagebrush, buttes, adobe hamlets)
  - [ ] Roads, more kinds of country (a kit each), bigger villages, stations and depots of
        more than one kind (the brick station and depot stand in the dry country too), a sand
        texture for dry ground, river banks finer than the 10 m ground grid, a river that
        truly runs downhill (the built-in hills have no valleys, so it follows the land up and down)
  - [ ] The new line only turns through square corners; gentler sweeps need pieces that keep
        the grid (or pairs of them)
- [ ] "a generative world like minecraft to make a never ending journey. follow rivers, go
      through villages and deserts, etc.": the line and the land generated in chunks ahead of
      the train and dropped behind it, with biomes. Today everything assumes one closed layout
      compiled and decorated at load (track mesh, blocks, signals, terrain texture, scenery
      instances), so this is a second kind of world beside the scene packs, not a tweak:
      layout pieces already compose procedurally, which helps. Needs per-chunk track, terrain
      and scenery, a route generator, and biome prop sets from Astra

Added by the user on 2026-12-25:

- [x] "make the game controls a bit friendlier? have a settings gear and panel? have a
      'sprint' mode for free mode exploring for keyboard and space mouse? make it easier to
      select cam views and available trains?": `src/ui.js`, `src/settings.js`. Left over: the
      bottom row of driving buttons is unchanged, no on-screen stick for flying on a tablet,
      sound has an on/off but no volume, 3D-mouse buttons untried on the device.

- [x] "a way to teleport (in free mode) to the various locations around the map, and maybe
      map view too": `src/map.js` (L). Left over: no zoom or pan, no small always-on map.
- [x] "a 'loading' screen with progress bar / stats": stages, times and facts in `src/main.js`.
      Left over: the bar's shares are fixed guesses, not measured, and the slow stage
      (painting the terrain) shows no progress within itself.

Added by the user on 2026-12-24 (their wording kept; the notes after each are an agent's reading):

- [x] Ability to run multiple trains: up to three (`?trains=`), kept apart by block working with
      signals and loop-exit gantries (`src/signals.js`). Checked by long simulated runs (4000 s,
      three trains, never closer than 150 m, goods train held at red 18 times); not watched live
  - [ ] Trains all run the same way round; no protection for a train driven backwards
  - [ ] Signals are colour lights only; semaphores, distant signals and a signal box are open
- [ ] Different tracks: more than one layout to choose from. A scene pack already carries its
      own layout, so this is mostly more scenes plus a way to pick one in the game
- [ ] (partly: N or the Train button changes the followed train; stabling out of sight is open)
      Switch between running and non-displayed trains: choose which train the cameras follow,
      and keep trains running that are not on screen (or stabled out of sight)
- [x] Sidings, a shunting yard and buffer stops (user, 2026-12-25): the `BUF` piece, two
      dead-end sidings at Ashby yard with standing wagons, and a shunting yard with a pilot
      sorting three cuts of wagons (`src/shunt.js`). The yard's rails are now in the layout, off
      the second siding, five roads, unsignalled.
  - [x] (2026-12-25) Goods trains exchange wagons there: a reception road through the yard,
        trips after every third depot call, real uncoupling and coupling. A driven train that
        meets yard stock couples below 4 m/s and crashes above (the user's choice). Headless
        runs and two stills only: nobody has driven into the yard by hand
  - [ ] The pilot cannot be driven or followed; wagons in tow hold no block on the main line;
        a train abandoned in a siding stops the yard
- [x] (a turntable, six shed roads and a roundhouse beyond the works, joined to the outer line
      by two R104 roads: spare engines come off shed, run a lap light and go back on,
      `src/yard.js`. Open: train engines changing at the shed,
      the player driving on to the table)
      A train engine workshop with turntable: a turntable is a new kind of track piece that
      moves, with engine-shed roads off it
- [x] Lakes or ponds: `terrain.lakes` in a scene pack; the engine sinks a hollow, paints a
      strand and draws rippling water. Ashby Vale has a lake by Thornfield and a pond near
      Ashby. Stills only: the ripples have not been watched moving
  - [x] Water and woodland props (reeds, jetty, willow, boat, ducks, swans, lilies, logs,
        stumps, ferns, timber) from Astra. Seen in stills from the lake, pond and forest
  - [ ] Shorelines are angular close up: the ground is modelled every 10 m
  - [ ] The hills are still the engine's own, but a scene can add hills of its own on top
        (`terrain.hills`), which the line cuts or tunnels through
- [x] Forests: `terrain.forests` with a painted floor, filled by `on: "forest"` scatter. Two in
      Ashby Vale. Scenery is now about 1.2 million triangles: cheaper far-off trees are open
- [x] A train driver console, with a toggle to go to full scenery: the driver's desk (C, or
      `?view=console`) with regulator and brake levers, speedometer with a permitted-speed
      marker, signal repeater and next-call plate; H or "Scenery only" clears the screen.
      Levers and keys exercised in headless Chrome; not tried by hand or on a touch screen
  - [ ] The desk is a flat panel over the view from the front of the engine: no modelled cab
        interior, and no whistle, gauges for boiler pressure or water, or sound
  - [ ] The reverser is forward/reverse only (no cut-off)

- [ ] The disused line (Thornfield, 2026-12-27; `docs/agents/track.md`, "Disused track"), left
      for later: abandoned wagons an engine can couple to and haul out (coupling exists only in
      the yard), a set of seized points, wildlife, the sound of bad track (as a variant to
      hear), a footpath to the foundry, and the user's other way of joining it: one connection,
      from the middle line across the outer one, in place of a way in and a way out.
- [x] (2026-12-27: British upper-quadrant, chosen by the user; `docs/agents/track.md`, "Semaphores, colour lights and speed boards". Left: white sighting boards, a signal box)
      Semaphore signals in place of colour lights, and speed limits to match (the user,
      2026-12-26: "convert signals to semaphores (need to figure out which standard to use)
      instead of modern lights, and speed limits (matching that earlier standard)"). Not started.
      First settle the standard with the user: which country's practice and period (arms that
      drop or rise for clear, home and distant arms, how a junction and a signal on a gantry are
      shown, lamps at dark), and how that practice marked speed limits, if it did at all. Look
      it up, do not guess, and record the source. `src/signals.js` already has three aspects,
      junction signals, gantries and signals facing each way on the middle line; the driver's
      repeater and the auto-driver's speeds follow whatever is chosen.

## Sprint 4: Scenery

- [x] Load scenery as a pack: new pack kind `scene` (layout, stops, terrain, props and rules to
      scatter them, set them along the track, run them along field edges, or place them)
- [x] A more detailed scene: `scene-ashby-vale`, generated by Astra: field patchwork with
      hedgerows, woods, lineside fences and telegraph poles, a farm, cottages, church, windmill
- [x] Scenery cost (2026-12-25): scenery is drawn in 400 m patches, culled out of sight and
      beyond 350 to 420 m (far trees as lighter stand-ins); the chase view went from 3.6 to
      1.8 million triangles a frame in headless Chrome. `?hide=` and the draw statistics in
      `tools/shot.sh`'s state are for measuring
  - [ ] Still not measured on a tablet: no frame rate has been taken
- [ ] A scene can add hills (`terrain.hills`) and water, but not yet roads, bridges or
      embankments; smoke goes up through a tunnel's roof; `scratch/shunt-test.mjs` is stale
- [ ] Not looked at closely by an agent: the placed buildings, animals and windmill up close

Done when: the default world is a scenery pack that is visibly richer than today's, and the old
procedural world still loads as a fallback.

## Voices: the sound of real engines, measured

Design: `docs/superpowers/specs/2026-12-24-steam-voices-design.md`. Plan: `docs/superpowers/plans/2026-12-25-steam-voices.md`.

- [x] A CC0 catalogue (`voices/`) of measured voices, each part saying which recording it came
      from; a tool that drafts an entry from a recording (`tools/measure_voice.py`); engines
      matched to the nearest voice by facts; the game's own sound rendered offline and measured
      with the same tool (`tools/voice-render.sh`); the engine card says whose voice it is
- [x] First entry: GWR 2251 No. 3205 (exhaust and whistle), from a CC-BY recording on Freesound
- [x] The user listened (2026-12-25, Ashby Belle, cab): great slow; at about 75 km/h it turned to
      noise with voices on or off. Kept after a listening test: the wheel rumble halved, and
      the beats of a turn unequal at speed (a gallop, invented). Tried and disliked: shorter,
      sharper beats at speed ("clappy")
- [x] A whistle worked out from the size of a real one (`calculated` in an entry): the Milwaukee
      Road 6-chime on the Copper Kestrel, from a public chart of chamber lengths. The user heard
      it against the borrowed whistle: "much better"
- [ ] More whistles from the chart (64 of them, nearly all North American) as engines of those
      roads arrive; the strengths of a chime's notes and how it opens are still guesses, and the
      chart's rule from length to note is its compiler's own, untested
- [ ] More rail-joint clank: there is not much of it (the user, 2026-12-25: "at some stage")
- [ ] The gallop from a real engine: measure how unequal the beats of a turn are, in strength
      and spacing, from a recording of an engine running fast, and let an entry carry it (one
      place for each beat of a turn, so only engines with as many cylinders can borrow it)
- [ ] More entries. Tried and left out: Freesound 112379 "K183" (Victorian Railways K class,
      CC-BY 3.0): close-up valve-gear clatter, beats found in one stretch of three. Not yet tried:
      CC0 whistles 71778 (Bidone) and 9923 (Heigh-hoo), engines not named; the CC0 departure
      125211 (keithpeter, Moor Street), engine not named; Wikimedia Commons
- [ ] A standing hiss: no entry has one yet, and a measured hiss is not made as loud as the plain one
- [ ] A Freesound API key (`FREESOUND_API_KEY` in `.env`, sent only to `freesound.org`; extend
      the secrets rule in `AGENTS.md` when it is added) and a small search-and-fetch helper. The
      website limits how fast pages may be fetched (HTTP 429 after two quick searches)
- [ ] Agree a tolerance for the comparison, once a few entries have been heard
- [ ] The measuring tool: sharpness of a weak band beside a strong one reads too sharp; a dip in
      the spectrum cannot be written down; how a whistle shuts (its pitch sagging) is not measured
- [ ] From the review of 2026-12-25, small things left: `unevenness` reads high on few beats
      (it takes the strongest of four means); a hiss wants a least length; the tool's command line
      tracebacks on a missing `--compare` or `--source` file and on a spectrogram of a very short
      stretch, takes a negative `--from`, and writes a `--to` past the end of the file into the
      entry; a measured whistle is about 1.7 dB louder than the plain one; a measured beat longer
      than 2 s is cut off, and a whistle shorter than its pitch climb is planned out of order;
      `tools/voice-test.html` hangs if a frame throws; `tools/check-voices.mjs` has no test and
      does not catch two files with one id; `src/sound.js` has no automated test; the nearest
      voice is taken before the 40% limit is applied, not the nearest within it
- [ ] Smoke puffs four to a turn whatever the cylinders; a Garratt should puff from two units
- [ ] Route 3, for engines nobody recorded: work the exhaust and whistle out from the engine's
      own dimensions (cylinders, valve events, chimney, whistle bell)

## The steelworks world (`scene-steelworks`)

Design: `docs/superpowers/specs/2026-12-25-steelworks-world-design.md`.

- [x] Plan 1, the railway proved (`docs/superpowers/plans/2026-12-25-steelworks-1-the-railway.md`):
      the district's line with stand-in stops, eight trains on seven services, a world chooser
- [ ] Plan 2, to be written from the labels in `AGENTS.md` ("The steelworks"): the plant as
      packs of its own (the spec's engine change 4: budgets by measuring; the district draws
      1.2 million triangles before any plant), the stop packs (two of them raised: 7.5 m of
      legs, 80 m long), ore and coal hoppers, torpedo ladles, coil and bolster wagons (each
      load a node called `load`), terraces, quay wall, pylons, the conveyor from the coke ovens
- [ ] Then, in this order (the user's): plenty of shunters; fire (tipping, pouring, glow,
      dusk); raised track over water; electric locomotives under wires
- [ ] Small things seen: bring the high line over the furnaces; the works' ground as more than
      one round patch; level the hills inside the works; the wharf nearer the water; give the
      two saddle tanks different names; a remembered world whose layout will not compile would
      stop the page at the loading screen (the fallback only catches a pack that fails to load)
