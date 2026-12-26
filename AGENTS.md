# Train Driver

A relaxing 3D train-watching game for the browser (Android tablet later). The player watches
trains run through countryside, switches cameras, and can drive. There is deliberately no
dispatching gameplay, economy, upgrade tree, timers or monetisation. (Real railway signalling
and block working are welcome: see `memory/dispatching-not-signalling.md`.)

Content is generated: a text description (later a photo or sketch) goes to a generator agent,
which returns an **asset pack** the engine loads with no engine change.

Status: prototype. No spec has been approved; treat design choices in the code as provisional.

## Hard rules

- **Original work only.** Nothing from any existing train game: no assets, names, liveries,
  regions or look. In particular, never copy anything out of the `pixelfederation-ts3` project,
  even as a placeholder. Third-party assets must be CC0, CC-BY or verified public domain, and recorded in
  `assets/CREDITS.md` (source, author, licence) in the same change that adds them. Before
  fetching anything, read `assets/SOURCING.md`: which licences, where to look, the steps, and
  when to stop and ask.
- **Recordings: played, or only measured.** A recording *played in the game* is an asset: CC0 or
  CC-BY, and credited. A recording that is only *measured* for the catalogue of voices
  (`voices/`) may carry any Creative Commons licence or be in the public domain; not one whose
  terms forbid such use (personal-use-only, "no analysis"), and an all-rights-reserved one only
  with its owner's permission. A measured recording is never committed: it stays under
  `scratch/research/sounds/`, and only a few numbers and where they came from go into the entry
  (`voices/README.md` has the rules; see `memory/measured-voices.md` for why). Published
  dimensions (a whistle's chamber lengths) are facts and may be used the same way: the numbers,
  and the document named in the entry.
- **Secrets:** `.env` holds a Sketchfab API token. Never print it, commit it, or send it anywhere
  except `api.sketchfab.com`.
- **Commit useful work locally by default** once it is done and checked. **Never push, deploy or publish.**
- The remote is `origin` (GitHub). Before the user pushes, `npm run secrets` must pass: gitleaks
  (`.gitleaks.toml`: the default rules and one for the Sketchfab token) over every commit on every
  branch and the uncommitted changes. The hooks in `tools/hooks/` run it on commit and push once
  linked into `.git/hooks` (`tools/gitleaks-check.sh` says how); never get past them with `--no-verify`.
- Python through `uv` only. Never use the system temp directory; use `scratch/` (git-ignored).
- Do not stop or reconfigure other workloads on this machine (the GPU is shared and usually full).

## Shared memory

`memory/` holds what agents have learned about how the user wants this project run: one fact per
file, indexed by `memory/MEMORY.md`. It is shared by every agent on every provider.

- **Read `memory/MEMORY.md` at the start of a session** and open any entry that bears on your task.
- **Add an entry** when the user corrects you, states a standing preference, or tells you something
  you would otherwise have to be told again. Not for task status, plans, or anything the code or
  git history already records.
- Format: a file `memory/<short-kebab-name>.md` with this header, then the fact, then for guidance
  a `**Why:**` line and a `**How to apply:**` line. Link related entries as `[[their-name]]`.

  ```
  ---
  name: <short-kebab-name>
  description: <one line, used to decide whether the entry is relevant>
  metadata:
    type: user | feedback | project | reference
  ---
  ```

  Then add one line to `memory/MEMORY.md`: `- [Title](file.md) — hook`.
- Update an existing entry instead of adding a near-duplicate; delete one that turns out wrong.
- The folder is committed: no secrets, tokens or personal details in it.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `src/` | The engine: three.js, plain ES modules, no build step |
| `src/pieces.js` | L-gauge track pieces, in studs: straights, curves, points. No engine dependency |
| `src/layout.js` | The layout format, the default line, and the compiler from pieces to the track network |
| `src/world.js` | Draws the track network; terrain |
| `src/viaduct.js` | The brick viaduct under raised track |
| `src/bank.js` | The earth bank under raised track of a layout run marked `bank: true` (the steelworks' slag line) |
| `src/grow.js` | A bigger world grown from a seed: cuts the layout at its `grow` places and lays in more line, with halts, goods depots, hills, rivers, woods, lakes and a patch of dry country. Pure: no three.js, no DOM |
| `src/tunnel.js` | Tunnels through a scene's hills: lining, portals and the hillside carried over the cutting |
| `src/bridge.js` | Iron truss bridges where level track crosses a scene's river: deck, trusses, abutments, piers |
| `src/trails.js` | Footpaths (a scene's `trails`): a ribbon on the land, a stone footbridge of several arches wherever one meets water, a boarded foot crossing wherever one meets a railway; the ways the Walking view and the map use |
| `src/fleet.js` | Which trains run: the ones a layout names (`trains`), or the engine's own list, as the URL would have them. Pure: no three.js, no DOM |
| `src/shunt.js` | The shunting yard: the pilot sorting cuts of wagons over a ladder of sidings, exchanging wagons with goods trains on the reception road, and what happens when a driven train comes in |
| `src/yard.js` | The engine shed: turntable, shed roads, roundhouse; engines going off shed for a lap of the line and coming back |
| `src/train.js` | Pack loading, placeholder vehicles, driving, routing through points, wheel and rod animation, swinging trucks, machine parts (`moving`: nodes spinning, rocking or sliding with the machine state), and a pack's `glows` (cloned machine-lit materials, ramped each frame beside its moving parts) |
| `src/glows.js` | Model checks for a pack's `glows` (the named root child, its meshes and their emissive materials), shared by the strict pack check and the tolerant loader. Pure: no three.js, no DOM |
| `src/roster.js`, `src/card.js` | Each engine's name and figures (from a real class of its kind, or invented with its own facts as for Radium Queen), and the in-game card that changes them |
| `src/drive.js` | Driving laws (piston, propeller, turbine, atomic), the machine state every law, moving part and voice reads (the atomic pile rising twelve seconds and falling twenty, its control rods one second behind, not stored), the stored states a law keeps through a change of hands (the turbine's steam, the atomic pile; lowered to the regulator when the train changes hands or the reverser moves: what is above the regulator is dropped, what is at or below it stays), the safety-valve decision and pile target (`atomicSafety`, `atomicPileTarget`, `AUTO_PILE_MODE`), how a machine part moves and how a pack's `moving` and `glows` lists are checked (`takeGlows`). Pure: no three.js, no DOM |
| `src/smoke.js` | Exhaust puffs |
| `src/daylight.js`, `src/sky.js` | The time of day: the sun's path, the light and colours for each hour and the clock (pure); and the drawing of it: sky dome, sun or moon, haze, lamps, lit windows, fire and a pack glow's optional halo at dark |
| `src/sound.js` | All sound, synthesised with Web Audio (no recordings): exhaust beats, hiss, rail joints, rumble, the dull clank of a coupling rod at low speed, brakes, whistle, crash, and the continuous drone an engine with a drive makes (tones and noise that follow its machine, the atomic valve roar following `safetyOpen`, and a soft hum for wheelsets on tyres); volume by distance and Doppler shift from the camera |
| `src/voices.js` | Voices: checks and loads the catalogue, matches each engine to the nearest measured voice, and plans what `sound.js` plays for exhaust, whistle and hiss (a beat-bearing drone's exhaust muffled by ×0.8 frequency and ×0.35 gain after either recipe); plans a drive's drone too (`DRONES`, one per drive, each with variants; the atomic pile hum's tones follow `pile` and its valve roar follows `safetyOpen`), what line it sounds at, and how dully an engine's rods knock (`rodClank`). Pure: no three.js, no DOM |
| `voices/` | The catalogue of measured voices of real engines (CC0): one JSON entry per class or engine, `index.json`, and `README.md`, which is the format |
| `src/console.js` | The driver's desk: levers, speedometer, signal repeater (DOM and SVG, styled in `index.html`) |
| `src/levers.js` | Trackside point levers the player clicks or taps to throw the points |
| `src/table.js` | Draws the turntables the player works (`TT96` pieces): pit, deck and its rails; the turning itself is `Train.turnTable` |
| `src/signals.js` | Block sections, and the signals and gantries that guard them |
| `src/scene.js` | Scene packs: loads the world's layout, terrain settings and scenery props, and places the props |
| `src/stops.js` | Stations and depots placed on the line |
| `src/cameras.js`, `src/input.js` | Camera modes; keyboard, gamepad and 3D-mouse input |
| `src/map.js` | The map (L, or the Map button): land, line, stops, water and trains from above, and a list of places; a click stands the free camera there (`CameraRig.teleport`), a click on a train follows it |
| `src/worlds.js` | The worlds listed on the settings panel, which one to open (address, then the player's stored choice, then Thornfield Main Line: `FIRST_OPENED`), and the address a newly chosen one opens at. Pure |
| `src/ui.js`, `src/settings.js` | The camera list, the train list and the settings panel (their frames are in `index.html`); the player's settings, kept in local storage, and the choice of a drive's drone variant (Sounds in the panel) |
| `src/main.js` | Scene setup, consist, controls, HUD, URL options (documented at the top) |
| `packs/<id>/` | Asset packs: `manifest.json` + `model.glb` |
| `generators/` | `INSTRUCTIONS.md` (the pack contract) and one script per generated pack; `closing.mjs` closes a line that is not square; `thornfield-line.mjs` is the third world's line |
| `tools/` | Dev tools: screenshots, importing and slimming third-party models (`import-prop.mjs` makes a slimmed GLB into a prop pack's model: scaled, turned, stood on the ground), measuring recordings (`measure_voice.py`), rendering our own sound (`voice-render.sh`), checks |
| `tools/route-curves.mjs` | Lists the curves and points a train meets from the start on the main or flat-out route, in the default line or a grown world; pure, used by the tests |
| `tests/`, `tools/tests/` | Automated tests (Node, under `tests/`): voices and drone plans, world grower, driving laws, atomic engine, pack checks, props, routes, signals, worlds, fleet, settings, sound drone, train parts, daylight, closing, run-world, steelworks, thornfield; and `tools/measure_voice.py` (Python, under `tools/tests/`) |
| `assets/` | Shared third-party assets, `CREDITS.md`, and `SOURCING.md` (how to find and bring in a third-party asset) |
| `memory/` | Shared agent memory (see above) |
| `serve.mjs` | Static dev server |

## Running

```
npm install
npm start                      # http://127.0.0.1:8123/, this machine only
node serve.mjs 8123 0.0.0.0    # also serve the local network
```

When serving the network, other machines are read-only and get 403 for dot-files, `scratch/`,
`tools/` and `generators/`. Keep it that way if you change `serve.mjs`. The host firewall (`ufw`)
must allow the port; that needs root.

A public demo goes on an external static host, never through a tunnel or port into this machine
(`serve.mjs` takes tunnelled requests as local). `tools/make-demo.sh` builds the copy to upload
from the last commit, with three.js moved out of `node_modules` (hosts drop that folder), and
zips it into `scratch/`; the user uploads it.

GitHub's `main` (the user pushes, never an agent) also deploys to Vercel at
https://train-driver-demo.vercel.app/: `vercel.json` has Vercel run `npm ci` and
`tools/build-site.sh dist` (the same copy `make-demo.sh` makes: the game only, three.js in
`lib/three/`) and serve `dist/`. Without that step it served the bare repo, where three.js is not
reachable and nothing loads. Check a change to either script by serving the built copy alone.

A player who has chosen no world opens in the third, Thornfield Main Line (the user, 2026-12-26;
`FIRST_OPENED` in `src/worlds.js`). `tools/shot.sh` and `tools/page-eval.sh` add
`scene=scene-ashby-vale` to a query that names no scene, so every check and address in this file
is still of the first world; in a browser, put `scene=scene-ashby-vale` in front of them (or pick
Ashby Vale on the panel).
The world is picked on the settings panel (kept in the browser as the setting `world`; the page
reloads without `scene`, `world`, `at`, `s` and `go`). `?scene=<pack>` wins over that and is not
remembered. A world that will not load (chosen, or the one a new player opens in) gives Ashby Vale; a pack named in
the address that will not load gives the plain built-in world. A new world is one line in `src/worlds.js`.
The second world is `scene-steelworks` (see "The steelworks"); the third is `scene-thornfield`
("Thornfield Main Line": see "Track", the paragraph on lines each way).

The panel also chooses, for the first world only, the engine on the first train, how many trains run
(up to eight: the engine's own list ends with the imported "Red Marten" on a goods train; nine once
started two in one block), and a bigger world's seed and length (settings `loco`, `trainCount`,
`grow`, `growLong`; "Start again with these" reloads without `loco`, `trains`, `world` and
`long`). `withChoices` in `src/worlds.js` puts them into the address's options where the address
says nothing, so `?loco=`, `?trains=`, `?world=` and `?long=` still win. Worked by a script in
headless Chrome (choices stored, the game opened again with them); not clicked by hand.

Useful URLs: `/?world=1` (a bigger world grown from the seed, any text; `&long=700` for longer still; `&kits=off` for no dry country; four trains by default, `&trains=6` at most), `/?service=freight` (goods train, calls at depots), `/?cam=wheels`,
`/?loco=<pack>&consist=<pack>,<pack>` (locomotives: `train-loco-pacific`, `train-loco-garratt`,
`train-loco-steampunk`, `train-loco-saddle`, `train-loco-turbine`, `train-loco-atomic`, and the imported `train-loco-soviet` and `train-loco-works-tank`),
`/?loco=train-loco-prop&drive=1` (the propeller trolley flat out under the player's hand;
`/?world=1&loco=train-loco-prop` in a grown world; `?try=prop:rasp` for another drone variant),
`/?loco=train-loco-saddle&consist=train-wagon-slag,train-wagon-schnabel&service=freight` (works train),
`/?loco=train-loco-turbine&drive=1` (the steam turbine express under the player's hand; `?try=turbine:rush` for another drone variant),
`/?loco=train-loco-atomic&drive=1` (Radium Queen under the player's hand),
`/?loco=train-loco-atomic&try=atomic:bell` (tries another pile hum variant for the visit; the default is `pulse`),
`/?loco=train-loco-atomic&voices=off&card=1` (the card with the synthesised pile hum and `Plain muffled beats (?voices=off)`, no measured credit),
`/?points=ashbyIn:straight` (set points by hand), `/?track=brick`, `/?scene=none`,
`/?trains=1..4` (one to four trains; default two), `/?time=20.6` (the hour of the day, clock stopped: dusk; `&day=48` starts it again, minutes to a day), `/?steam=off` (no chimney smoke or leaking
steam from the scenery; V),
`/?at=thornfield,58,78,6,-90,-4` (the market place and its hot-air engine), `/?view=console` (the driver's desk, C),
`/?view=scenery` (nothing on screen but the view, H), `/?s=1680&drive=1` (start under the
player's hand flat out just before the fast line), `/?s=1560&speed=54&drive=0.6&trains=1` (derail
at the next corner and bring the crane out), `/?follow=<n>`, `/?accidents=off`, `/?crane=off`, `/?yard=off`,
`/?lod=off` (far-off vehicles drawn whole, not from their lighter stand-ins),
`/?voices=off` (no measured voice parts from the catalogue, for hearing it against the measured
ones: an engine without a drive keeps the plain voice, while one with a `drive` keeps its
synthesised drone; Radium Queen's card still names the hum and its variant and reads
`Plain muffled beats (?voices=off).` with no measured attribution),
`/?at=shedArr,10,-10,95,0,-89` (over the turntable), `/?at=start,545,-40,16,-20,-14` (Ashby yard),
`/?s=1680&drive=1&points=yardIn:branch&trains=1` (flat out round to Ashby yard and through its reception road),
`/?at=yardRoad,-60,-25,14,-150,-12&service=freight&warp=2500` (the yard, about when the first goods train is exchanging wagons).
`?yard=off` leaves out the engine shed and the shunting yard's engine and wagons (its rails stay).

## Checking your work

Automated tests cover the voices, the world grower and the driving laws: `npm run test:all` runs `npm test` (Node, every `tests/*.test.mjs`: atomic, closing, check-drone, daylight, drive, fleet, grow, pack, props, routes, run-world, settings, signals, sound-drone, steelworks, thornfield, train-parts, voices-drone, voices and worlds)
and `npm run test:py` (Python through `uv`, `tools/measure_voice.py`). `node tools/check-voices.mjs`
checks the catalogue and prints whose voice each engine has; run it after changing `voices/` or
the facts in `src/roster.js`. `tools/voice-render.sh <engine> drone` renders a drive's continuous
voice (TRY=<drive>:<variant> one of its variants; BLOW=1 feeds `safetyOpen` to its driven
stand-in, e.g. with NAME=lift beside the closed control) and `node tools/check-drone.mjs
<render .json>` compares the lines it sounds at with what its plan says, within 3 dB.

Measured for the final Radium Queen pack (2026-12-26, measured, not heard): the closed-valve
drone renders `pulse`, `low` and `bell` each had 8 of 8 lines readable and `check-drone` PASS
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
the signals check below) and fails if any track end is left open or nearly meets another, or
if two tracks that are not one junction come within 3.4 m of each other at one height
(`fouling` in `tools/scene-layout.mjs`: a line can close perfectly and still lie across
another, where no signal protects it and trains pass through each other; the steelworks'
first outer line did). Run it after
changing `src/pieces.js` or a layout, together with `node tools/check-signals.mjs`, which fails
if a signal post or gantry leg stands within 2.3 m of any track. `tools/page-eval.sh '<query>'
<script.js>` runs a script inside the loaded game and prints what it returns (`game.run(seconds)`
there runs the trains, crane, shed and yard on, as `?warp=` does; `game.clashes`): use it to check
anything the state of a still cannot say. `tools/check-alone.sh` checks that a vehicle whose
pack says it does not couple is left alone: not booked by the yard, nothing in tow, a hard hit
on a cut still an accident, and `?consist=` leaving it out (or leaving the wagons out behind
it); it prints one PASS or FAIL line per case.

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
and format, no sample differs by more than one step and at most 0.5% of samples differ at all.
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

WebGL works in headless Chrome here with `--use-angle=vulkan --enable-features=Vulkan`.
Do not use `--virtual-time-budget` for screenshots: model and texture loads do not finish under it.

## Track

The line is laid out from L-gauge track pieces (see `memory/track-is-l-gauge.md`). Piece geometry
lives in `src/pieces.js` in studs, apart from how it is drawn, because the pieces may later be
exported for 3D printing: keep it exact and keep three.js out of that file. A layout
(`src/layout.js`) is a list of pieces; ends that meet are joined automatically. The game scales
1 stud to 0.287 m so the 5-stud gauge is standard gauge. The main line is level and so is the ground under every
track; a run can climb above it (`S16*70^26`: up to 26 studs over 70 pieces), and raised track
is carried on a brick viaduct that the engine works out by itself (`src/viaduct.js`: wall,
arches, and an iron girder span where a pier would stand on another track). Gradients pull on a
train (`_slope` in `src/train.js`). A scene can stand hills on the line (`terrain.hills`): the track stays level,
the ground is dug into a cutting through the hill (`makeGround` in `src/world.js`), and where
the hill is more than 9 m over the rails the cutting is roofed as a tunnel (`src/tunnel.js`);
tracks abreast share a bore (two or three: all are judged at the point half way between the outermost, so they go in side by side; three under a hillside at a slant once went in metres apart, the wall over one mouth across the others). The land's own mesh, a corner every 10 m, lies flat just under the floor in every cutting through a hill and under every tunnel's roof, and `src/tunnel.js` lays the true ground over it finely (the skin: 2.5 m squares, the cutting's sides and the hillside over a tunnel, lapping 20 m on to the hill: `LID_LAP`); a portal's wall stands as high as the hillside across its mouth. Seen in stills at all four of the third world's mouths, the first world's and one of the steelworks'; a field's colours stop at the skin, which is plain grass. A hill is pressed flat in the level ground kept round a stop (a stop's `clearM`, 70 m by default, and 60 m more of fade), and a tunnel is judged by the hill as the land has it: stand a hill clear of every stop (the steelworks' mines tunnel once stood in a meadow, its hill flattened by Corvane Town's station 150 m off). No signal stands within 30 m of a tunnel. While the followed
engine is in a tunnel the views keep following from above the hill (the user's choice), except the cab, and the
front and wheels views, which stand in the bore ahead of it. The default
scene has one hill, 26 m high, just beyond Ashby yard: about 235 m of tunnel on both running lines. Points and signals are always on the level; a stop may also stand on raised track where it is level (`railHeightM` on the stop; the viaduct leaves a gap `lengthM` long and the stop's own model, or a plain trestle stand-in, carries the rails: `src/viaduct.js`, `src/stops.js`).

Record where a piece's numbers come from in a comment beside it, and mark invented pieces
`invented: true`. Do not guess a commercial piece's dimensions: look them up.

Trains follow the points. Points left on "auto" are set by the approaching train for a stop it
serves; the player can override them (P, or the Points button), or click the lever beside any
set of points (`src/levers.js`; a bigger toy lever in the brick look). A lever thrown under a
moving train derails it; under a standing train it is locked.

Trains run the way a line is laid, so traffic the other way has a line of its own, laid the other
way round (a run with `at: [x, y, degrees]` in studs joins no other; `tests/routes.test.mjs`). A
train may also be put on facing against its line (`facing: -1` on a layout's train): it runs and
calls like any other, and two that meet head-on both wait at red, for ever, so only a line nothing
else runs on by itself may be worked both ways. That is the middle line of
`tests/fixtures/three-lines.mjs`: `fast` points lead on to it from the line each way, `rejoin`
points lead off it again each way, and the far end of each way in is `trail` (a train that meets
those toe first keeps straight on: the branch leads on to another line against its traffic). A
train left there by the player takes the next `rejoin` points that face it; one driven flat out takes the
`fast` points on to it from either side and keeps it until the regulator drops below half. A layout's train may also wait to be taken out
(`waits: true`: it stands until the player takes the regulator, calls nowhere while driven, and
left to the auto-driver goes home to the stop that serves its service, a `park` stop on a siding
to buffers, and waits again facing the way it came in; `tests/fixtures/park-line.mjs`). No world uses any of this yet;
a third world is being built on it (the user's design, 2026-12-26: a loop of twelve sides at odd
headings, a line each way with the fast middle line between, works and the crane's home on a line
across the middle, Thornfield again with the Copper Kestrel waiting in its park to be found and
driven, wyes and turntables the player works). Its line so far is `generators/thornfield-line.mjs`
(pure; `tests/thornfield.test.mjs`). `generators/scene-thornfield.mjs` makes the pack
`scene-thornfield`, "Thornfield Main Line", third on the panel's list: it hands its line, land
and name to `generators/scene-ashby-vale.mjs` (`globalThis.SCENE_WORLD`, explained at the top of
that file), which sets the first world's countryside and all of Thornfield out from the labels
`thornfield`, `ashby` and `millbrook` on whatever line has them; so the village is the first
world's own, piece for piece, and the high line's leg stands 400 studs past the `thornfield`
label as it does there (nothing from `lowOut` on is the solver's). The scatter is to the square
kilometre (`scale`), four hedges give way where the level way out passes, and Ashby Vale's own
pack still comes out byte for byte. The line is: the twelve sides (`SIDES`: name, pieces, the
corner after it), three lines abreast (down innermost and clockwise, middle, up outermost and
laid the other way, each side written clockwise and turned end for end by `back`), sways of all
three, eleven turns on to the middle line and eleven off (`X`), Ashby Vale on a loop each way and
Thornfield, where the up line steps a spacing further out past the train shed (`EASE600`). A line across
the middle, laid and worked north to south (`trunkRun`): in from the down line on the level
(`chordIn`) and from the up line over a flyover (`flyIn`, `flyRun`, joining at `flyJoin`),
past Sedgeby yard (`shunt`, set out as Ashby yard), Sedgeby Goods, Sedgeby Works on a dogleg (the
crane's home, a loop on the left) and the engine shed's roads (`yard`), all on its left, and at
`lowOut` either out on the level to the down line west of Thornfield (`lowRun`, `lowJoin`) or
up the high line, through Thornfield's village as in the first world but the other way round,
over all three lines and down into the up line (`highJoin`). A north line (the user, 2026-12-26: "a north line parallel to the
south line through the centre"; `northRun`, fitted by `fitNorth`, its straights cut to measure with
`SX` pieces): beyond the shed's roads a single line leaves the south line (the line across the
middle) on the left (`northOut`), turns back round the east of the shed and runs north beside the
south line, 48 m east of it past the works (clear of the works' building) and 33 m past the depot and the yard, which lies between
the two (`EAST`), then due north beside the foot of the flyover and round into the down line just
west of Ashby Vale (`northJoin`: its trains go on east). The crane takes it when that is the shorter
way to a wreck, an engine off shed leaves north and south by turns (`high`: `northOut` for `light`
every 2, counted by trips off shed) and comes home by the chord or the flyover, and a goods train
goes north one round in three (`every: 5` of its calls), right round the down line and in by the
chord, missing Millbrook that round. A train under the player's hand that calls nowhere is a light
engine too, and is sent the same way where the points are left on auto. The yard's south end is
joined to both lines: its headshunt runs out into the south line (`yardSouth` branch,
`yardRejoin`) and on round to the north line, where a northbound train under the player's hand can
turn in (`northIn`, set by its lever or P; `trail`, so nothing running by itself does, and
`yardFan` likewise). Run headless (8,000 s, no clash, twelve calls at Millbrook to twenty at
Sedgeby Goods) and in the browser by script (an engine off the north line into the yard's south
end, on to a cut of wagons from that side, coupled, and backed out with them into the south line;
three trips off shed, all home; a train put off and back on in 310 s; no clash); seen on the map and
in two stills. A way west off it at the north end (`westRun`): it leaves on the left north of the
yard (`westOut`), crosses the south line on the level at 45 degrees between the yard and the foot
of the flyover, runs up the west side of the chord, climbs a bank, goes over all three lines west of
the chord 7.5 m up, turns left and comes down a bank outside the up line along the `fast` side, and
jogs in to join it short of the sway (`westJoin`). Engines off shed that go north and goods trains
that do go west and east by turns (`high`: `westOut` every 4 for `light`, every 10 for `freight`);
a goods train that went west goes round the up line to Millbrook. A level crossing is a layout's
`crossings: [[label, label]]` (a plain piece on each line near where they cross): what stands
within 4 m of the other line is one block, taken like points with the section beyond, with a signal
at each way in; the rails just cross (no crossing piece is drawn) and the fouling check lets the
pair be. Run headless (8,000 s, no clash, a goods train west) and in the browser by script (three
trips off shed, home; the crane out and back); the crossing and the bank seen in two stills, the
flyover on the map only; nobody has watched a train held at the crossing. Two ways on to the north
line at its south end (`southRun`, `southFlyRun`): from the down line on the `bend` side east of
Thornfield (`southIn`), north-west on the level round the north-east of the lake to the north line
east of the shed (`southJoin`); and from the up line a little west of that (`southFly`), up a bank
outside it, over all three lines at the corner beyond, and down a long bank into the level way
(`southMerge`). Nothing running by itself takes either except the crane on its way to a wreck (an
engine off shed would go round and round: its turns are counted by trips, not by where it is), so
they are the player's: set `southIn` or `southFly` by its lever. Under test (an engine sent each
way with the points set, to the north line and on) and seen on the map and in three stills. Millbrook Goods is on a road of
its own 83 m outside the up line. Goods trains go round by the line across the middle, the high
line, the up line and the flyover. Each of the three is closed by `solve` (`closed`;
`LINE_DRAFT=low` prints where the fork and joins are when one will not close). The Copper Kestrel waits on a siding
off the down line east of Thornfield station (`parkIn`, the stop `Thornfield Park`), facing
out: driven off forwards it runs 20 m against the down line and is let on to the middle line at
`fJoin` (`escape` in the layout: the `trail` points on the down and up lines; a train under the
player's hand that meets one toe first takes the branch); left to the auto-driver it goes home
by the up line, the flyover, the level way out and round the down line, and stands head first
in its siding. The layout says `lines: 'each-way'`: the crane and engines off shed do not keep
to an outer line (there is none) and come home by `high` entries. Run headless (seven trains,
8,000 s, no clash, five trips to the yard; the park engine taken out and left) and in the
browser by script (3,000 s, two engines off shed and back, no clash; trains derailed on the down
line, the up line and the line across the middle, the crane out to each in 340 to 620 s and home
again). Seen on the map and in seven stills (the Kestrel on its siding, Ashby Vale's two loops
with the flyover behind, Thornfield from the east with the high line, its market place, a train
in the country; 2,500 s in the browser with the scenery, no clash). Nobody has driven anything
there. Its siding ends on a turntable the player works (`TT96`, `src/table.js`: J or
the Turn button when the whole of a train under the player's hand stands on one and is at rest;
it rides round about the table's middle in 14 s and stands the other way on the same track; a
waiting engine left at its own buffers counts as home): turned by script headless and in the
browser, seen at rest in one still, never watched turning. Thornfield's station there is a pack of its own
(`stop-thornfield-station`, made by `generators/stop-thornfield-station.mjs` from the first
world's station generator through `globalThis.STATION`: the train shed spans all three lines and
is 112 m long, with an island platform between the middle and up lines and a footbridge to it;
the up line's stop is `bare`), and the Kestrel's siding ends 65 m from the lake in a park laid
out on the side away from the running lines (`PARK` in `generators/scene-thornfield.mjs`: limes,
lamps, benches, rose beds, a bandstand, people). Both seen in stills (the station from one end,
the footbridge not seen close; the park from above and from its lawn). Still to come: wyes (on a line worked
one way a wye turns nothing: one needs the lines drawn apart round it), a table with more than
one road, scenery of its own (the yard, Sedgeby Goods, the works and the shed stand in open
fields; nothing but the first world's village, farm, lake and two woods is placed by hand).
Its land (`RIVERS`, `TARN`, `HILLS` in `generators/scene-thornfield.mjs`, which fails if a river
meets itself or the other, passes under points, a yard or raised track, or a hill stands over a
stop, points or raised track): a river in from the east under the three lines, across the country
inside the loop, under the level way in from the down line and into Thornfield's lake; a brook in
from the west under the three lines to a tarn; nine hills, the three lines in a tunnel under two
of them (north-east and south-west sides), three more woods. Seen on the map and in stills (two
of the three bridges, one tunnel mouth and its hill; 1,500 s in the browser, no clash); the
brook's bridge not looked at. (Tunnels and cuttings: see the paragraph on hills above.) Walking country (the user, 2026-12-26: trails between the
points of interest, inns, stone footbridges; `TRAILS`, `INNS`, `POSTS` in the scene generator,
which fails if a path meets raised track, points, a yard or a railway under a hill): three
footpaths, about 6 km (the Lakes Way from Ashby Vale station to Thornfield station, the Tarn
Path from the edge of Thornfield to a view over Sedgeby yard, the Crossways between them), two
stone footbridges over the river, eight foot crossings, five inns of two kinds and six
fingerposts (`generators/thornfield-scenery.mjs`: props added to the first world's library
through `build`, with room made by `sceneBudget` in `generators/pack.mjs`), all listed on the
map. A Walking view (last in the camera list, only where there are paths: `_walk` in
`src/cameras.js`) strolls a path at 1.4 m/s, brisker with the forward key, the other way after
the back key, on to a joining path at its end. `?at=@<east>_<north>,...` stands the camera at
plan coordinates. Seen in stills (the map, one inn, a footbridge from the path and from the
water, a foot crossing, one frame of the Walking view) and walked by script (the camera moved
along a path and from the end of one on to another); nobody has walked it by hand, a walker
does not wait for trains at a crossing (2026-12-26, after the user found a path through the park's turntable and through hedges: the Lakes Way now goes through the park, over the siding and beside the pit, the generator fails if a path comes within 14 m of a turntable or buffers, and scenery gives way to paths: `onWay`, `acrossWay` in `src/scene.js`; seen from above in two stills), the inns' windows light at dark but that was not looked
at, nobody is seen on the paths, and a path over a field is one plain colour.

Several trains run at once under block working (`src/signals.js`). Each set of points is a block,
plain line is cut into sections of about 450 m, and a train must claim a block before entering
it; points are claimed together with the section beyond, so a train never stops across them.
A train claims no further than its next station call. No plain section ends, so no signal
stands, within half a stop's length plus 20 m of it (stations may roof the track). Signals show red, yellow or green, and
stand on a gantry where two roads run side by side. Each line is signalled for the way it is
laid (a run with `at` is followed from its first piece; the branch of `trail` points met toe
first is no route), and track a route comes on to against that (the middle line of three:
`seg.both`) has signals facing each way. No signal stands between two sets of points less than
60 m apart (a crossover's two, or two crossovers close together: the plain line between goes
with the points ahead as one block), and a signal within 45 m along the line of a neighbouring
track's is drawn back abreast of it, on one gantry (`back`: trains stop that much sooner). A
signal before facing points is a junction signal: an arm of five white lamps for each way off
before the next section (slanting towards the branch; a second to the same side lies level),
lit when the signal is clear and the points lie that way; a plain signal has none
(`tests/signals.test.mjs`; seen in one still, unlit). N or the Train button changes which train
the cameras follow.

The default line has a high line for goods trains (layout key `high`): it leaves the outer line
before Thornfield, climbs a 320 m bank, crosses over both running lines beyond the station, runs
through the village on arches 7.5 m up and comes down across the middle of the loop to rejoin
after Ashby Vale. A goods train takes it after every other call at Millbrook; it is one block.
A layout may have several such lines (`high` as a list, each `{ points, service, every }`) and
may list services that live on the outer line (`outerServices`: straight on at `rejoin` points,
the branch at `fast` points). Otherwise a train takes whichever way at a set of points reaches
the next stop it serves soonest (`_pick`, `_stopBeyond` in `src/train.js`, looking 1200 m
ahead), which is enough for any loop with a stop on it; `tests/routes.test.mjs` runs a small
layout (`tests/fixtures/two-lines.mjs`) to check all of this.

A siding ends at buffer stops: the `BUF` piece, whose far end is the only end a layout may
leave unjoined. Points that lead only to buffers are `dead`: the auto-driver never takes them,
even set by hand, but a driven train does, and it comes off if it meets the buffers at more
than 4 m/s. Ashby yard, outside the outer line opposite Ashby Vale, is a shunting yard (layout
`shunt: { root }`, `src/shunt.js`): a loop off the outer line is its reception road (in at
`yardIn`, out at `yardOut`), and off that a 69 m lead and a straight diagonal ladder of
right-hand points fan five sidings 15.78 studs apart. Yard track is `yard` in the network: it
holds no blocks, has no signals and no levers, the pilot sets its points, and yard stock is
`unsignalled` (it never claims a block). (`standing` in a layout still leaves wagons on a
siding as scenery; the default line no longer uses it.)

A layout may name its trains (`trains`, planned by `planFleet` in `src/fleet.js`): then those run,
all of them unless `?trains=` says fewer, the cameras open on the first, and `?loco`, `?consist`
and `?service` change that one only (`?coach`, `?n` and `?s` do nothing). The default line names none.

A goods train (or one of the service `shunt.service` names) makes a trip to the yard after every
third call at a depot, if the yard will book it (one at a time): its service becomes `trip`, it
keeps to the outer line round to the reception road and stands at the stop there
(`type: 'yard'`, no building), held, while the
pilot draws up to three wagons off its tail into a siding and couples a cut from another siding
on (`Train.split`, `Train.join`). Then it is a goods train again and goes on to Millbrook.

A train under the player's hand can go in too (set `yardIn` with its lever, the yard's own
points with P). Meeting anything in the yard at more than 4 m/s is an accident: both come off,
and are back on after 90 s without the crane. Slower, it buffers up; a cut of wagons couples and
goes with the train until set down in an empty siding (Y, or the button that appears). The pilot
stops work while such a train is in the yard and, if it had nothing in hand, stands clear on the
wagons in one of the sidings.

The engine shed's roads end at the turntable with the `TTE` piece (the other end a layout may
leave unjoined). Points with one way leading to a turntable are `toShed`; a train with
`toShed` set takes them. A route may run from signalled track on to track with no blocks and
back (`_signals` in `src/train.js` skips what has no block and asks for the first block beyond).

The default line is double: an outer line runs right round, 16 studs outside the main line
(R160 corners outside R144). A crossover is two sets of points, branch to branch. A layout names
points as `fast` (main to outer) and `rejoin` (outer back to main): a train driven with the
regulator at 95% or more takes the fast points and stays on the outer line until the regulator
drops below half; everything else leaves the outer line at the next `rejoin` points. The goods
depot is on the outer line, and a works siding outside it is the breakdown crane's home.

A train whose speed gives more than 58.5 m/s² sideways on a curve derails (`_tooFast`, `_wreck`
in `src/train.js`; the figure is the user's choice, see `memory/accidents-wanted.md`): 177 km/h
on an R144 corner. It ploughs straight on up to 45 m and lies there, keeping its blocks so the
signals protect it. The breakdown crane (a train with `home`, `outer` and an `errand`; worked
by `breakdown()` in `src/main.js`) runs from the works to stand abeam on the other track, swings
its jib over, and the train is drawn back on; with no crane (`?crane=off`) it rights itself
after five minutes. `?accidents=off` disables derailing. A driven engine tops out near
209 km/h; the auto-driver stays far inside the limit.

The track is drawn in one of two looks, `real` (ballast, timber sleepers) or `brick` (studded
toy-brick track, generic and unbranded): `?track=brick` or the K key. Both must keep working.

## The steelworks

`scene-steelworks` ("Corvane Steelworks", `generators/scene-steelworks.mjs`; design in
`docs/superpowers/specs/2026-12-25-steelworks-world-design.md`) is a second world: a steelworks
and the district that feeds it, about 3 km by 2 km of line (and the slag line beyond it) on 4.2 km by 3.1 km of land.
It has seven plant packs (`plant-*`, placed by the `PLANT` table in the generator, which fails
if one stands within 12 m of a track or in the river) and, in the same table, five third-party
prop packs (`sideways`: a lattice crane on the quay, a gantry crane by the wharf, a coal barge and a sailing barge on the river (`afloat` in a prop's manifest: it rides on the water), and five pylons
of a second power line going west from the substation; `assets/CREDITS.md`). Both power lines carry wires (`wires` in the scene, drawn by `src/scene.js`; seen in two stills), eleven stop packs, five wagons of its
own, and small scenery in the scene's own model (`generators/steelworks-scenery.mjs`: town,
quay, works clutter, pylons, country, people; 42 props, about 1,250 copies; plain figures of a few boxes (townsfolk, pitmen, gangs of workmen at a brazier, a dray, a handcart: placed in the town's streets and beside the works' roads, and strewn thinly over the works' ground, where one may stand inside a building; seen in two stills, they do not move), six house chimneys that smoke (added to the manifest after `save`); a brick wall round the works' ground and the power station's (`fence` on a country in `terrain.countries`: `src/scene.js` sets a panel prop round the outline, with gaps at tracks, stops and water; seen in two stills, it steps down slopes panel by panel and has no gates); among them three covered conveyors made to measure from the compiled line (`conveyors`: coal from the bunker up to the coke ovens' coal tower, coke over the high line to a junction house, and a stock gallery along the foot of the furnaces' skip hoists; the generator fails if a leg stands within 5 m of a track or a gallery passes less than 6 m over one; seen in four stills, nothing moves on them)). Still to come: then more shunters, fire and dusk, raised track over
water, and electric locomotives (the user wants those last).

The main line and its outer line run clockwise round a six-sided loop whose sides are at odd
headings to each other and to the compass (the user asked for that: `memory/odd-angles.md`),
the high line cuts across it at a slant and the works stand at a skew. Such a line does not
close by counting pieces: `generators/closing.mjs` solves whole-stud lengths for a few chosen
straights (`gap`, `solve`, `straight`; `tests/closing.test.mjs`), and the generator's
comments say which. The running lines also sway (`sway`, `SWAY` in the generator: the invented
sweeping curves R1600 and R1616 of `src/pieces.js`, 459 m radius, ease the double line 10 to
15 m aside and back; one on the fast side, two on the east, one on the south, and a slighter one each on the yard and north sides; the west side, all loops and junctions, has none) and the river
wanders between its bridges (`wander`). "North", "south" and so on below are the sides' names. Everything else hangs off
the outside of the outer line: on the north side the mines branch (`minesIn`: a tunnel under a ridge of three humps, then the pits on a road each, so a train at one does not hold a train for the other: `oreMine` on the branch itself and `coalMine` on a road that leaves at `minesFork`, runs 78 m to the north of it and comes back at `minesJoin`; each train takes the road its own pit is on, and the points have levers like any others) and the points for the high line (`highIn`), which climbs beside
the outer line, crosses both running lines, runs south across the middle on arches, over the
south side and the works circuit, level over `coalBunker` and `oreBunkers` (raised stops),
and comes down to `highOut`; on the south side the works (`worksIn` down to a circuit run
anticlockwise through `slagRoad`, `castHouse` and `steelShop`, back up at `worksOut`; the
circuit is a wedge, its near side 11.25 degrees off its far side, and must keep three plain
blocks or its two trains wait for each other for ever: no section ends within 60 m of the high line),
`mills` and `wharf`; on the west side `craneRoad`, the exchange yard (`exchange`, set out as
Ashby yard) and `powerStage`. `town` and `halt` are loops inside the main line. The river
comes in from the east, crosses the east side (`eastBridge`) and the south side
(`southBridge`), and runs west below the works and past the wharf; the slag line's return crosses it twice more.

Services: `ore` (mine, bunkers), `coal` (pit, coke oven bunker, power station), `hot` (cast
house, melting shop), `slag` (cast house, then out by `circuitOut` after that call, round the outer line to `slagIn` on the west side and up the slag line to the tip `slagBank`, a raised stop on a bank of slag; then back by the slag line's own return: down, over the river (`slagSouth`), east along its far bank, over it again (`slagNorth`), under the high line between the bunkers and into the cast house road at `slagBack`, so it never comes back by the running lines: the `high` list sends it out, and the return is closed by `solve` like the rest), `steel` (mills, wharf, and a trip to the
exchange yard after every third call), `passenger`, and the crane. `ore`, `coal` and `steel`
are `outerServices`; `ore` and `coal` take `highIn` every time. The layout names its eight
trains. It names no `grow` places, so `?world=` leaves it as it is. `tests/steelworks.test.mjs`
runs all eight for 8,000 s. The numbers that set it out (`SIDES`, `TURNS`, `P`, `CL`, `circuit`, `leave`, `D`)
are explained at the top of the generator: change them there, never the manifest.

## A grown world

`?world=<seed>` grows the world (`src/grow.js`, called from `src/main.js` after the scene pack
loads; the pack itself is not changed). A layout names two places where it may be cut
(`grow`: the west ends of the two long sides of the default line). Everything east of the cut
moves away by `?long=` pieces (default 420, 1.9 km) and new double track is laid in each gap:
straights, and loops that go out and back through square corners (main R160 with the outer
line's R144 inside it on a left turn, R144 and R160 on a right), so every piece stays on the
16-stud grid and the loop closes by counting. A try that comes within 80 m of old track, 60 m
of itself, or into the scene's lakes, woods, towns, hills or stops is thrown away and another
made (up to 80, each with fewer and shallower loops). Then: halts on long straights (the
layout's first station pack, an invented name, a hamlet of the scene's cottages, church and
farm), hills over other long straights (a tunnel or a cutting), and woods and lakes beside the
new line, placed by `at: [x, y]`; the scene's scatter counts grow with the land. The land is no
longer always 2600 m square: `sizeM` goes to `buildTerrain` and `buildScenery` (a scene that is not
grown may ask for its own size with `terrain.sizeM`; a grown world's wins). The same seed
always gives the same world; `tests/grow.test.mjs` checks that, and that the line closes.

Also grown: a goods depot on the outer line of a straight of 84 pieces or more (crossovers
as at Millbrook; its `Leave` points join `rejoin`; the layout's depot pack, an invented
name); rivers (`terrain.rivers`, points on the plan), each crossing the middle of a plain
straight square on and wandering both ways to the edge of the land, or to a lake where it is
hemmed in, 75 m clear of all other track; and, when a kit is given (`kits`, loaded by
`src/main.js` from `packs/kit-*`; `?kits=off`), one patch of dry country about 600 m in
radius astride the new line (`terrain.countries`): sand for grass and fields, the kit's
scatter (`on: 'dry'`) in place of the scene's, and the kit's hamlet at a halt inside it. A scene may lay
patches of any kind of its own: a scatter rule's `on` is the `kind` of one of `terrain.countries`.

The ground digs a river's channel under the track too (`makeGround`: `gully`, `stream`),
and `src/bridge.js` carries each track across on an iron truss with stone abutments and a
pier for every 40 m; tracks abreast stand side by side. No signal within 30 m of a bridge.

For a long line: the track is drawn in 400 m patches (rails and ballast out to the haze,
sleepers to 520 m: `buildTrackMesh`), the nearest-track search and the joining of track ends
use buckets, `track.lapM` is once round the main line (trains start evenly round it, the
crane searches that far, the yard keeps a booking a fifth of it in seconds).

## Engines

Every locomotive pack has an entry in `src/roster.js`: an invented name, the real class its
figures come from, and power, tractive effort, top speed and weight. Say in a comment which
figures are published and which are estimates, and look published ones up rather than guess.
The laws of driving live in `src/drive.js`: `pistonPull` is the law as it always was (effort at
low speed, then power over speed, fading at top speed, shared by the weight of the whole train)
and what the auto-driver always drives by, whatever a roster entry says. A `drive` in a roster
entry names another law for the player's hand (so far `prop`, `turbine` and `atomic`); a drive the engine
does not know falls back to the piston law. The `turbine` law (`src/drive.js`, `TURBINE`) is
weak from rest, at full force from half speed, with steam three seconds behind the regulator
(`steam`, a stored state: shut the regulator and it falls away, rather than cutting at once) and
a small reverse turbine of its own. The `atomic` law is the piston law times the pile's heat
(`pile`, a stored state rising twelve seconds and falling twenty behind the regulator); its
control rods (`rods`, not stored) follow the regulator a second behind (see `machine` in
`src/drive.js`). Stored pull is dropped at once when the train changes hands
or the reverser moves: the stored state falls to the incoming regulator (`dropStored` in
`src/drive.js`, called at the top of `Train.update`); every unit of dropped pile then vents up
through the dome for half a second plus two seconds (`ventS` on the train), overlapping losses
keeping the later expiry. The pile also lifts the safety valves while it outruns the regulator
by more than 0.3 (`atomicSafety` in `src/drive.js`, its timing kept on `Train` outside the
machine as `_safety`, exposed as `pileLift`): by hand strictly that excess alone at once, even
braking; under the auto-driver only with the brake clear both before and after `_drive`, and
then for at least one second of simulation time from the opening, never restarted while open
and cleared on a change of hand or a wreck; the excess is `pile > target + 0.3 + LIFT_EPS`
with the named constant `LIFT_EPS = 1e-9` against binary rounding. Three named pile modes
(`AUTO_PILE_MODE` in `src/drive.js`) select both the pile's target (`atomicPileTarget`) and
`atomicSafety`'s opening rule: `'b'` is the release policy above (ordinary `machineThrottle`
target, brake guard, one-second minimum); `'a'` keeps the ordinary target and opens by the hand's
plain rule (no brake guard or minimum); `'c'` has the pile follow speed over top speed alone
throughout, including braking, and opens by the same plain excess rule (in traffic it stays
silent because the pile follows, not because opening is forbidden). `Train` passes no mode, so
the constant decides; only an engine with the atomic drive
works out a pile safety at all. Under the auto-driver, how the pile behaves is a provisional
choice the user has still to confirm: `AUTO_PILE_MODE = 'b'` in `src/drive.js` keeps the
ordinary `machineThrottle` target and lets the valves lift only with the brake off (both brake
readings zero) and for at least one second. Measured on the merged line (2026-12-26) in the
deterministic 3,000 s traffic runs of `tests/atomic.test.mjs` (default line, two trains, seeded
as `runWorld`): the Queen's pile lifted 8 times in passenger service for 69.00 s (2.30% share;
lengths 11.25 s once and 8.25 s seven times; peak pile 0.978243; median cruising pile 0.338448;
over the fins' 0.6 for 1,203.25 s), union 7.16% (44 starts), against her ordinary boiler's 36
lifts for 145.80 s (4.86%); running light her pile lifted 2 times for 26.70 s (0.89%; both
13.35 s, starting 756.55 s and 2,232.45 s; peak 0.993929; median cruising 0.274958; over fins
1,218.45 s), union 4.40% (28 starts), against the boiler's 26 lifts for 105.30 s (3.51%). The
Ashby Belle control's boiler lifted 36 times for 145.80 s (4.86%) passenger and 25 times for
101.25 s (3.375%) light. No completed automatic pile lift was shorter than 1 s, every one began
with both brake readings zero, and the Queen's pile-lift share is far below her boiler's; the
ordinary boiler's lifts are independent of the pile's. A wreck clears `ventS`, `pileLift`, the timer and `safetyOpen`
in the same call and a handover on a wreck vents nothing. The dome is open (`safetyOpen`) for
ordinary boiler blowing, live pile lift or a vent, each independent: the boiler's old pressure
latch stays its own. Under the auto-driver the machine follows the regulator that would
hold the speed, not the one shown (`machineThrottle` in `src/drive.js`): the shown throttle is
dv / (push·dt), 0 at a steady speed, so without the rule a driven machine idles while cruising. An entry may set `tipsAt` (default 1): the sideways acceleration
that derails is times it. The player changes the figures on
the engine card (G); changes are kept in the browser's local storage per pack. Overdrive (O)
multiplies power by 2.5, effort by 1.4 and top speed by 1.7 while the player is driving, which is
how a train gets fast enough to derail. Add a roster entry in the same change as a new
locomotive pack; without one it runs on middling defaults and is called "Engine". The engine
card (G) names the engine's drive beside its figures, and its sliders' ranges reach down to a
trolley's (1 t, 20 kW, 1 kN). A train pack may say it does not couple (`couples: false`): it
runs alone, whatever the URL asks to be put behind it, and the yard will neither couple wagons
to it nor book it a visit.

An engine's voice comes from the catalogue in `voices/`: measurements of real engines, each
part (exhaust, whistle, hiss) saying which recording it was measured from. A roster entry's
`kinId` and `facts` (cylinders, where they are, driving-wheel diameter, gauge, engine units:
looked up, not guessed) decide it. An entry for the engine's own class wins; otherwise each part
comes from the nearest entry (same number of cylinders first, then nearest driving wheels), a
borrowed exhaust retuned by the ratio of driving wheels and a borrowed whistle shifted up to 3%;
if the nearest has drivers more than 40% different, or the engine has no facts, that part is the
plain voice `sound.js` always had. `voice: '<entry id>'` on a roster entry pins one (for the
parts that entry has; a pinned whistle is not shifted). A whistle can also be worked out from
the published size of a real one, with no recording (`calculated` in an entry): the Copper
Kestrel has the Milwaukee Road 6-chime that way. The rhythm
is always the engine's own: four beats to a turn for two cylinders, six for three, and a
Garratt's two units each beating for itself. Above 4 beats a second the beats of a turn become
unequal in strength and spacing (`gallop` in `src/voices.js`, whole from 8 a second): identical
beats that fast blur into noise. The pattern is invented and was chosen by the user's ear, as
was the level of the wheel rumble (`wheelRumble`); see `memory/sound-by-ear.md` before changing
either. The engine card says whose voice it is. Adding an
entry (see `voices/README.md`) changes the matches by itself; `node tools/check-voices.mjs`
shows them. If `src/voices.js` and `voices/README.md` disagree, fix both in the same change.

An engine with a drive also has a continuous voice (`drone` in `src/voices.js`: one per drive,
each with named variants the player picks between) layered under its pitched one: tones and noise
that follow the machine rather than the wheels, with the Doppler shift. `droneNow(plan, machine,
safetyOpen = false)` reads every state in `STATES` from `src/drive.js` (clamped 0..1 if finite, 0
if missing or NaN), derives `thrust` from `revs` as ever, looks up the chosen variant's
definition in `DRONES[drive].variants[plan.variant]` and passes it and `safetyOpen` to the drive's
`levels`; a missing machine silences every layer.
The turbine's is five layers (gear whine and blade tone by road speed, fan roar and hum by the
draught, a rush by the steam), its rods knocking dully below 32 km/h, in the mix only; `whine`
is the default only until the user chooses. The atomic drive's is the pile hum (`DRONES.atomic`,
label `pile hum`, `beats: true`, default `pulse`; variants `pulse` 55/58 Hz with figures
1/0.85/1.6, `low` 43/47 Hz 1/0.65/1.6, `bell` 68/73 Hz 0.75/1/1.6), two fixed tone layers with
harmonics 1, 0.5, 0.3 and 0.2 and one 1,200 Hz Q 0.65 bandpass valve roar, no rod knock: tone RMS
is `plan.level × share × (0.2 + 0.8 × pile)` (20% cold floor, 60% at half pile), while the valve
noise is its full share only while `safetyOpen`, zero shut and independent of pile. The panel's
Sounds list chooses a variant (its own place in the panel, kept in local storage), and
`?try=<drive>:<variant>`
tries one for the session without saving it; the variant played is `droneVariant(drive,
voiceChoice(drive))`. `DEFAULTS` has `voiceProp: 'putter'`, `voiceTurbine: 'whine'` and
`voiceAtomic: 'pulse'`; the derived stored key is `voiceAtomic`, and an unknown or inherited
variant name resolves to the default. The default `pulse` stays provisional: the user listened
to the three hums once (2026-12-26, on a laptop over the LAN) and none was perceivable there; a
trial an octave up (110 and 113 Hz) was perceivable and the user wants it as the default, but it
is not in the game yet and `pulse` is still the default (see Known gaps). `?try=` is shared with the whistle listening test
(`src/sound.js`): an entry without a colon is a whistle id, one with a colon a drive's variant. A
wheelset drawn on tyres (`"tyres": true` in its manifest) hums softly
instead of the rumble and makes no knock at the rail joints.

The atomic engine's voice stands on two independent sources: the invented synthesised pile hum,
and the ordinary catalogue match for its piston-side parts (a borrowed exhaust retuned by the
wheel ratio and a borrowed whistle shifted up to 3%; 1,800 mm two cylinders takes GWR 2251 No.
3205's 192 Hz band at 168 Hz). For a beat-bearing plan (`voice.drone.beats === true`),
`exhaustBursts` applies an invented, unmeasured condenser muffle after either ordinary recipe,
measured or plain and after its normalisation: frequency × 0.8 and gain × 0.35, with attack,
decay and Q unchanged (the 168 Hz band plays at 134.4 Hz). Other drives' beats, plan layers and
exact old behaviour are unchanged; with an empty catalogue or `?voices=off` the hum plays and
the beats are plain muffled beats. `src/sound.js` passes `train.safetyOpen` to `droneNow`, so
the valve roar follows the same decision as the smoke; a wreck still silences the whole drone
and an exhaust solo mutes it. A beat-bearing drone's card line is handled separately in
`voiceLine(voice, { off })`: matched it reads `Voice: pile hum, synthesised ("pulse"). Muffled
beats from GWR 2251 class No. 3205.`; with no entry, `... Plain muffled beats.`; with
`?voices=off`, `... Plain muffled beats (?voices=off).` and no measured attribution. The
attribution is derived from `voice.from.exhaust`, and another measured part from a different
entry is named separately. Non-beating drone lines and the non-drive plain-off line are
unchanged. `src/main.js` passes the explicit catalogue status. `tools/check-voices.mjs` prints
a beat-bearing drone's synthesised label without "measured from no machine" and keeps the
separate catalogue rows. `tools/voice-render.sh`'s `BLOW=1` sends `&blow=1` to
`tools/voice-test.html`, which sets `safetyOpen` on the driven stand-in for that render without
adding a `Math.random` call before the voices are fitted.

Radium Queen (`train-loco-atomic`, `generators/train-loco-atomic.mjs`, schema 1.4.0) is the
atomic 6-8-6: an invented engine and name with no `kinId` or voice pin, but `facts` of her own
(`6-8-6`, one unit, two outside cylinders, 1,800 mm drivers, 1,435 mm gauge) so the nearest
catalogue entry gives her piston-side voice. The figures are from the 1954 University of Utah
X-12 proposal as reported by two secondary accounts (Atomic Skies, "To Peoria by Atom", and Ron
Miller, Gizmodo, "The Days of Atomic Locomotives in America", read 2026-12-26): 7,000 hp normal
(5,219.9 kW, rounded to 5,220) and 720,000 lb combined (326.5865 t, the nearest card step
326.5 t); starting effort 400 kN is estimated, and top speed 150 km/h and 23 m over buffers
for the 27.6 m table are rigged for play. Her pack is 23 m over the ends, 3.042 m wide, 4.533 m
high as built (control rods raised reach 4.566 m, still under the 4.6 m brief), 67,400
triangles, 5 materials, about 4.3 MB. Ten wheelsets in descending Z (`wheelset_1..10`: 0.46 m
for the three-axle `prow` and `cab` trucks, 0.9 m for the four drivers), four rods all on
`wheelset_5` (0.9 m, exactly `facts.driverMm / 2000`, the render page's radius), moving parts
`control_rods` (slide y, by `rods`, 0.6 m) and `governor` (spin y, by `pile`, 120 a minute),
only two outlets (`safety` at [0, 4.18, -1.58], `wisp` at [1.31, 3.38, 5.1]) and nine glows:
`port_1`..`port_8` each its own direct root child and cloned material, colour `#14b84c` with a
0.9 m halo, four a side, plus `fins` (`#902411`, `above` 0.6, no halo). The generator measures
the swept clearance on eight traversals: 0.176 m minimum on both R144 (needs ≥ 0.15 m) and R104
(needs ≥ 0.05 m). `tests/atomic.test.mjs` compares the real manifest and GLB through
`buildPackVehicle` and exercises the assembly for the 60 s loaded window (control rods 0.379 m
at 1 s full demand, hot ports and fins by pile); the traffic runs use the pack and
`engineFor('train-loco-atomic')` from the start and match the plan's windows.

Her figures' standing: 7,000 hp normal output and 720,000 lb combined are published secondary
accounts of the 1954 University of Utah X-12 proposal (Atomic Skies; Ron Miller, Gizmodo; read
2026-12-26; the original feasibility report was not verified), converted and rounded to 5,220 kW
and 326.5 t; the 400 kN starting effort is estimated; the 150 km/h service speed and 23 m over
buffers are rigged for play (the proposal's 160 ft would overhang the 27.6 m table); the engine,
name and appearance are invented, with no X-12 attribution. The pile rises twelve seconds and
falls twenty; the control rods follow the same effective regulator one second behind both ways.
By hand a 60 s full-regulator run shut off without brake still pulls as the pile falls: in the
scripted browser run pile was 0.773553, 0.602444, 0.365401, 0.299165 and 0.134423 at +5, +10,
+20, +24 and +40 s while speed rose 107.183, 110.669, 114.659, 115.496 and 116.345 km/h; pile
lift lasted 23.90 s (60.05–83.95 s, inside 23.8–24.05 s), off at +24 s, and the ordinary boiler
lifted again at +38.30 s (inside 38.2–38.4 s) and was still blowing at +40 s. Under full brake
from the same 60 s run she stopped 33.75 s later at s 1404.1849 m and held exact for 10 s; shut
off early, especially a light engine or before a yard (see Known gaps). Changing hands at speed
with the incoming desk shut dumps the pile (0.5 + 2 s of vent per unit dropped): scripted at
54 km/h, manual→auto dropped 0.917915 to 0.001501 with vent 2.335830 s and auto→manual dropped
0.918256 to 0 with vent 2.336513 s, each with a safety jet. Heated 36 s at full brake (pile
0.950213), then shut, reversed and released the brake in one frame, s and speed stayed exactly
unchanged, pile dropped to 0, vent was 2.400426 s with a jet then silence by 5 s, and opening
in reverse moved 1.180 m backwards in 5 s. The auto traffic table, overdrive wrecks (89.80 s at
s 2820.17 m on R160R fast; 89.75 s at s 2817.36 m on R144R held main), engine card/voices UI
and measured sound are recorded under Known gaps and Checking. Nothing here was driven by hand
or heard by an agent: the fifteen Task 9 stills were seen by the orchestrator, the driving,
traffic and UI checks were scripted in Node or headless Chrome, and the sound was measured, not
heard.

## Asset packs

`generators/INSTRUCTIONS.md` is the contract between generator and engine. Summary: metres,
+Y up, +Z forward along the track, rail-top at Y = 0, scale baked in, the engine draws the track.
Kinds so far: `kit` (the scenery of one kind of country for a grown world: props, scatter by the square kilometre and a hamlet; `kit-drylands`), `prop` (one third-party model with its own animation, stood about by a scene's
`packs` list; not generated), `scene` (a whole world: layout, stops, terrain and scenery props with placement
rules; default `scene-ashby-vale`, `?scene=none` for the plain built-in world), `train` (one vehicle, optional spinning wheelsets, a jackshaft: a wheelset marked so carries no rail wheels and turns with the wheels it is coupled to, steam rods, trucks that swing on
curves, exhaust outlets, machine parts: nodes that spin, rock or slide with the engine's machine state rather than with the wheels, and `glows`: root groups whose materials the engine clones per target and vehicle, lights from a machine state between an optional `above` threshold and 1, and may give an optional `halo` radius in metres for one soft nighttime sprite per mesh; schema 1.4.0) and `stop`
(station or depot). An exhaust outlet's `type` is one of `steam` (puffs in time with the
wheels), `diesel`, `wisp`, `safety` (the safety valves: boiler blowing off, pile lift or vented pile steam), `plume` (a steady stream whose
strength follows the machine's draught: a turbine's chimney) or `gush` (a low white cloud at
starting, while the drain cocks are open). Trains call only at stops that serve their `service`. A train pack may say
`"couples": false`: the vehicle always runs alone, nothing is put behind it and a yard will not
couple wagons to it (give it `"service": "light"`, which calls nowhere).

Worked example (`packs/train-loco-atomic/manifest.json`, schema 1.4.0, Radium Queen; the
manifest excerpt is also in `generators/INSTRUCTIONS.md`): `moving` has `control_rods` (slide
`y` by `rods`, `travelM` 0.6) and `governor` (spin `y` by `pile`, `perMin` 120), both direct
root children; `glows` has eight `port_1`..`port_8`, each its own direct root child with its
own material, `by: "pile"`, colour `#14b84c` (green) and `halo: 0.9`, plus one `fins` glow
`by: "pile"`, colour `#902411`, `above: 0.6` and no halo. Its two exhaust outlets are `safety`
(at `[0, 4.18, -1.58]`) and `wisp` (at `[1.31, 3.38, 5.1]`): no chimney, no `steam`, `plume`,
`gush` or `diesel`; the connecting rods supply the drain cocks and the synthesised beat-bearing
exhaust is muffled. The port faces are `Paint and masonry` (0) and the fins `Iron` (1), while
the cab slits are `Glass` (2) and the headlamp `Lamp glass` (4), with no `Molten` (5) or baked
emission on the machine-lit nodes: the cloned glow materials stay lit by day independently of
Sky's dusk rules, only the optional port halo fades with darkness, and neither a glow's sprite
nor its light falls on other meshes. Its four `rods` all name `wheelset_5`, `radiusM` 0.9 m,
which is exactly roster `facts.driverMm / 2000` (1800 / 2000) and the render page's
`rodRadiusM`; the voice render page takes the rod's wheelset radius from the manifest and
refuses a rod whose wheelset has no radius, so the manifest and roster facts must agree. Beyond
300 m the lighter stand-in shows no glow, halo or machine parts.

If the engine and the instructions disagree, fix both in the same change. `moveRod` in
`src/train.js` and the "Wheels and rods" section must always agree exactly.

Generated packs are reproducible: `node generators/<id>.mjs` rebuilds `packs/<id>/` byte for
byte. Change the generator and re-run it; never hand-edit a generated `model.glb`.

### Generating a new pack

Generation is delegated to a Paseo agent on `codex/gpt-6.3-astra` ("Astra"). Brief it with:

1. "Read `generators/INSTRUCTIONS.md` and follow it exactly."
2. The pack id, kind and the crude input (description, and any photo or sketch path).
3. Which existing helpers to reuse (`generators/pack.mjs`, `platform.mjs`, `wagon-parts.mjs`),
   and that it must not change their behaviour or edit `src/`, `tools/`, `assets/`, other packs.
4. A request to report any instruction that was ambiguous, so the instruction set gets fixed.

The generator does structural checks only. The visual check with `tools/shot.sh` is yours.

### Importing a third-party model

A rigged Blender file becomes a `prop` pack with `tools/blend-to-glb.py` (run through
`uv run --python 3.11 --with bpy==4.2.0 python -I tools/blend-to-glb.py -- <in.blend> <out.glb>
<first frame> <frames per cycle, 0 to measure> <samples> <seconds per cycle> <scale> <drop regex>`):
it opens the file with its scripts disabled, bakes one cycle of the rig's motion into plain
keyframes and writes a GLB the engine loops. Vehicles go through the tool below.

`tools/import-model.sh <source.glb> <pack-id> <length-m> [flip|noflip] [drop-regex]` rescales a
model, sits it on the rails and writes `packs/<id>/model.glb`; write the manifest by hand and add
the credit. Downloads are untrusted: keep them under `scratch/research/`.

A heavy model goes through `tools/slim-glb.py` first (usage at its top; Blender through `uv`):
it thins each mesh to a number of triangles that goes with its size, shrinks the textures and
writes them as JPEG, and can narrow running gear drawn to a wider gauge than ours. Record the
options used in the manifest's `provenance.changes`, so the pack can be made again from the
download (`train-loco-soviet`: 2.7 million triangles and 235 MB down to 220 thousand and 19 MB).

## Daylight

The world has a clock (`src/daylight.js`, pure, `tests/daylight.test.mjs`): sun up 05:30 to
20:30, a day in 48 minutes by default with the dark hours three times as fast (settings panel:
the hour the world opens at, and how long a day lasts, 0 for a stopped clock). Everything is a
function of the sun's height: one table of colours and strengths (`KEYS`), invented and chosen
from stills. `src/sky.js` draws it: a dome round the camera shows the day photograph fading
into a painted dusk and a starry night (`scene.background` is no longer used once the photo
has loaded), the one shadow lamp is the sun or, at night, the moon, and exposure rises by half
in the dark. As it gets dark, materials that glow are turned up by name (`TURN_UP`: the pack
writer's `Lamp glass` and `Molten`), plain `Glass` is lit from inside (every window of every
generated building and coach alike), each mesh of `Molten` gets a soft glow that rides with it,
and three point lamps stand at the fires that count for most from the camera. A material with
no name is left alone (signal and point lamps set their own, and a train pack's `glows` clone
their materials and clear the clones' names so Sky leaves their face emission to the machine).
Each train shows a white lamp at its head and a red one at its tail (`trainLamps`: glows that
light nothing). A pack glow with an optional `halo` radius gets one private soft additive sprite
on each of its meshes, centred on the mesh's local bounding-sphere centre and twice the radius
across, at opacity `level × dark`; `trainLamps` visits them before its daylight early return so
noon still hides them, they ride inside the full model (out of Sky's `glowing` and `fires` lists,
the three fire lamps and the far stand-in) and fade by day while the face stays lit. Weather and
seasons are wanted later.

## Known gaps

- Daylight (2026-12-25): seen in stills only at 13:00, 16:30, 19:30, 20:18, 20:36, 21:12,
  21:24 and 01:00 (the furnace bank, the cast house, Corvane Town, Ashby Vale). Nobody has
  watched the light change, the fires flicker or the lamps move from fire to fire. A train's
  head and tail lamps (seen in two stills) sit at one fixed height whatever the vehicle and light nothing, the scene's own small buildings (town, farms) and imported models keep dark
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
  card and voice selectors were exercised by script (`try=atomic:bell,prop:rasp`, the three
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
  once, on a laptop (2026-12-26): none of the three hums was perceivable there (measured: 72%
  of the hum's energy under 100 Hz, nothing over 400 Hz); a trial an octave up (110 and 113 Hz)
  was perceivable and the user wants it as the default; it is not in the game yet, and `pulse`
  is still the default. The valves' roar and the muffled beats have not been commented on by
  ear, and nobody has compared them on other speakers.
- Radium Queen review findings still open (measured through a real Train in Node, 2026-12-26):
  a hot pile out-pulls the full brake on a light Radium Queen at low speed: the pile's pull
  ignores the brake (400 kN on 326.5 t is 1.225 m/s² at full pile, the full brake about 1.11).
  Light, at full pile and full brake: from 3 m/s the speed first rose to 3.11 m/s and she stood
  after 13.5 s; from 10 m/s she ran 164 m (45 m with a cold pile); from 26 m/s 515 m (300 m
  cold). With four coaches the brake wins. So a light Queen must be shut off well before a
  yard; whether the brake should cut the pile's steam is undecided. Taking the Queen from the
  auto-driver at speed with O or the faster key hands her over at the auto-driver's shown
  regulator, about 0 at a steady speed, so the pile is dropped (to 0.02 in one trial) and she
  coasts about 12 s while it heats again; overdrive then starts with no power. The turbine does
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
- Accidents are derailments only: trains cannot collide (a driven train is braked at red, which
  also makes derailing speed hard to reach with another train close ahead).
- Engines on shed for the player (2026-12-26): the train list shows the engines on shed after the
  trains; picking one has the shed turn it out next (`call` in `src/yard.js`; the shed sends one by itself at a time, the player may ask for more: both out and home by script; asking drops a move the shed had not begun, one begun is finished to clear the table, and the engine asked for says whose turn it waits on ("next off shed, once Gadfly is clear of the turntable")
  ), the cameras follow it, and the player's hand does nothing until it is off the table.
  Under the player's hand it goes where the points lie (`toShed` acts for the auto-driver only);
  given back, it goes home. A layout's `yard.spares: 'all'` stands every kind of engine no train
  has on shed, if it fits the table (the third world: Brindle, Gadfly and Spindle). Worked by
  script in the browser (called, out, driven 4.7 km, given back, home; no clash); nothing clicked.
- The engine shed beyond the works (layout key `yard`, `?yard=off`): its two roads join the
  outer line on R104 curves (the user allowed tight radii in low-speed areas), and about every
  two minutes a spare engine is turned, runs a lap of the outer line as a light engine (one more
  train until it is back) and goes on shed again. The table and shed roads have no blocks or
  signals, the shed (not the player) drives an engine while it is on them, only single
  engines that fit the 27.6 m table use it, and the pit is painted on level ground. Run
  headless (16 trips) and seen in stills only.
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
  line and the north line (see "Track"), and a road is a siding all the same. Wagons coupled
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
