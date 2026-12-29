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
- **Commit useful work locally by default** once it is done and checked. **Never push, deploy or publish unless the user explicitly asks;** when they do, do it (after `npm run secrets` passes).
- The remote is `origin` (GitHub). Before any push, `npm run secrets` must pass: gitleaks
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

## Read before you work

| File | Read it before working on |
|---|---|
| `docs/agents/track.md` | Track, layouts, signals, yards, turntables and the worlds' lines |
| `docs/agents/steelworks.md` | The steelworks world |
| `docs/agents/grown-world.md` | A grown world (`?world=`) |
| `docs/agents/engines.md` | Engines, drives, voices, sound and the roster |
| `docs/agents/daylight.md` | Daylight, the sky and night lighting |
| `docs/agents/known-gaps.md` | Known gaps, limits and unchecked things |
| `docs/agents/urls.md` | Useful URLs and running options |
| `docs/agents/checking.md` | Checks, tests, screenshots, baselines and sound measurement |

Keep this file under 32,768 bytes: Codex loads no more of it, and `tests/agents-doc.test.mjs` fails above 30,000. New detail goes into the file under `docs/agents/` for its part, and a new limit or unchecked thing into `docs/agents/known-gaps.md`, in the same change as the code. If the engine and one of these files disagree, fix both in the same change.

## Layout

| Path | What it is |
|---|---|
| `index.html`, `src/` | The engine: three.js, plain ES modules, no build step |
| `src/pieces.js` | L-gauge track pieces, in studs: straights, curves, points. No engine dependency |
| `src/layout.js` | The layout format, the default line, and the compiler from pieces to the track network |
| `src/gauge.js` | Standard and narrow gauge: what a segment's rails carry, what a vehicle can be set to and what crossing a changer makes of it (`canSet`, `setFor`, `across`, `slideAt`), the changer's speeds, whose block a narrow way through shared points is (`blockFor`), where the breakdown crane can come (`craneReaches`), and `NoRails`, thrown where a vehicle has no rails to stand on. Pure: no three.js, no DOM |
| `src/world.js` | Draws the track network; terrain |
| `src/viaduct.js` | The brick viaduct under raised track |
| `src/bank.js` | The earth bank under raised track of a layout run marked `bank: true` (the steelworks' slag line) |
| `src/grow.js` | A bigger world grown from a seed: cuts the layout at its `grow` places and lays in more line, with halts, goods depots, hills, rivers, woods, lakes and a patch of dry country. Pure: no three.js, no DOM |
| `src/tunnel.js` | Tunnels through a scene's hills: lining, portals and the hillside carried over the cutting; a smaller bore for narrow-only track; a mine's lining is left to `src/mine-look.js` |
| `src/mine.js` | The shape of a mine: the track under a hill that says `mine` made one hollow of galleries, caverns and lever bays (`mineParts`), and the field that says how far a place is from rock (`mineField`); mouths, depth, thin rock, where its lamps hang (`lampSpots`), where a camera view goes in one (`viewIn`, `boredAt`), who may throw its levers (`leverReach`) and what the map leaves off (`mapHides`). Pure: no three.js, no DOM |
| `src/mine-look.js` | Draws a mine from that field (`buildMines`): floor, rough walls and roof as one mesh, timber sets along the galleries, the curtains and the card at a mouth, lamps and glowing ore, a bulb and one light over the levers; lights it (`light`) and says which mine a place is in, how deep, and which track the map leaves off. Builds in Node |
| `src/bridge.js` | Iron truss bridges where level track crosses a scene's river: deck, trusses, abutments, piers |
| `src/trails.js` | Footpaths (a scene's `trails`): a ribbon on the land, a stone footbridge of several arches wherever one meets water, a boarded foot crossing wherever one meets a railway; the ways the Walking view and the map use |
| `src/fleet.js` | Which trains run: the ones a layout names (`trains`), or the engine's own list, as the URL would have them. Pure: no three.js, no DOM |
| `src/shunt.js` | The shunting yard: the pilot sorting cuts of wagons over a ladder of sidings, exchanging wagons with goods trains on the reception road, and what happens when a driven train comes in |
| `src/couple.js` | Coupling and meetings, the rules: what a meeting at each speed is, who couples, where wagons may be set down, what finds a hidden thing. Pure |
| `src/wagons.js` | Wagons standing on plain track (`buildWagons`): stood by a layout or set down, picked up at the tail, and what meets them |
| `src/shed.js` | The engine shed's geometry: its sizes from a layout's `yard`, where the turntable stands, the shed roads, which fill first and where an engine stands on one. Pure: no three.js, no DOM |
| `src/yard.js` | The engine shed: turntable, shed roads, roundhouse; engines going off shed for a lap of the line and coming back |
| `src/shed-look.js` | What a shed with `look: 'works'` looks like (Thornfield's): roundhouse, sunk pit, open roads, coal stage, water tower, cinder yard, lights; drawn once by `src/yard.js`, which keeps the plain look |
| `src/train.js` | Pack loading, placeholder vehicles, driving, routing through points (only over rails every vehicle fits; a vehicle that can changes gauge on a changer, its wheels sliding), wheel and rod animation, swinging trucks, machine parts (`moving`: nodes spinning, rocking or sliding with the machine state), and a pack's `glows` (cloned machine-lit materials, ramped each frame beside its moving parts) |
| `src/glows.js` | Model checks for a pack's `glows` (the named root child, its meshes and their emissive materials), shared by the strict pack check and the tolerant loader. Pure: no three.js, no DOM |
| `src/lamps.js` | Driving lamp kinds, pack checks and loading (`checkLamps`, `takeLamps`), a train's glows, beams and tail (`lampPlan`) and the angle of view (`glowFade`). Pure, no three.js or DOM |
| `src/roster.js` | Each engine's name, figures (from a real class of its kind, or invented with its own facts as for Radium Queen) and card facts (`engineFacts`) |
| `src/card.js` | An engine's collectable card, drawn: the front (`cardFace`, from what `src/collection.js` says), and the back with the name and the sliders that change the figures (`buildCard`); styled in `index.html` (`.tc`) |
| `src/cards.js` | The collection (the Cards button): a panel with a grid of small cards, any of which opens large (`buildCards`); framed and styled in `index.html` (`#cards`) |
| `src/collection.js` | The engine cards: which ones the player has, their numbers and what a card's front says (the figures as built). Pure: no three.js, no DOM |
| `src/drive.js` | Driving laws (piston, propeller, turbine, atomic), the machine state every law, moving part and voice reads (the atomic pile rising twelve seconds and falling twenty, its control rods one second behind, not stored), the stored states a law keeps through a change of hands (the turbine's steam, the atomic pile; lowered to the regulator when the train changes hands or the reverser moves: what is above the regulator is dropped, what is at or below it stays), the safety-valve decision and pile target (`atomicSafety`, `atomicPileTarget`, `AUTO_PILE_MODE`), how a machine part moves and how a pack's `moving` and `glows` lists are checked (`takeGlows`). Pure: no three.js, no DOM |
| `src/smoke.js` | Exhaust puffs |
| `src/daylight.js`, `src/sky.js` | The time of day: the sun's path, the light and colours for each hour, the light in a mine (`underground`) and the clock (pure); and the drawing of it: sky dome, sun or moon, haze, driving lamps (three spots shared by the followed train, or one), lit windows, fire and a pack glow's optional halo at dark |
| `src/sound.js` | All sound, synthesised with Web Audio (no recordings): exhaust beats, hiss, rail joints, rumble, the dull clank of a coupling rod at low speed, brakes, whistle, crash, and the continuous drone an engine with a drive makes (tones and noise that follow its machine, the atomic valve roar following `safetyOpen`, and a soft hum for wheelsets on tyres); volume by distance and Doppler shift from the camera |
| `src/voices.js` | Voices: checks and loads the catalogue, matches each engine to the nearest measured voice, and plans what `sound.js` plays for exhaust, whistle and hiss (a beat-bearing drone's exhaust muffled by ×0.8 frequency and ×0.35 gain after either recipe); plans a drive's drone too (`DRONES`, one per drive, each with variants; the atomic pile hum's tones follow `pile` and its valve roar follows `safetyOpen`), what line it sounds at, and how dully an engine's rods knock (`rodClank`). Pure: no three.js, no DOM |
| `voices/` | The catalogue of measured voices of real engines (CC0): one JSON entry per class or engine, `index.json`, and `README.md`, which is the format |
| `src/console.js` | The driver's desk: levers, speedometer, signal repeater (DOM and SVG, styled in `index.html`) |
| `src/levers.js` | Trackside point levers the player clicks or taps to throw the points (one in a mine from inside it only) |
| `src/table.js` | Draws the turntables the player works (`TT96` pieces): pit, deck and its rails; the turning itself is `Train.turnTable` |
| `src/signals.js`, `src/semaphore.js`, `src/limits.js` | Block sections, and the signals and gantries that guard them; semaphore arms, brackets, ground discs and speed boards drawn; curve limits and where the boards stand (pure) |
| `src/scene.js` | Scene packs: loads the world's layout, terrain settings and scenery props, and places the props |
| `src/stops.js` | Stations and depots placed on the line |
| `src/cameras.js`, `src/input.js`, `src/touch.js` | Camera modes (with the engine in a mine, most go into the gallery ahead of it); keyboard, gamepad and 3D-mouse input; what two and three fingers do to the Free view (pure) |
| `src/changelog.js` | What is new, for the player: shown first on the loading screen once after it changes (setting `seen`). **A change the player would notice goes in here in the same commit**, as a summary: one line an area, three an entry at most, no list of each thing (a new entry gets a higher `v`). Pure |
| `src/map.js` | The map (L, or the Map button): land, line, stops, water and trains from above, and a list of places (an unlit mine's galleries left off, its name at its mouth); a click stands the free camera there (`CameraRig.teleport`), a click on a train follows it |
| `src/worlds.js` | The worlds listed on the settings panel, which one to open (address, then the player's stored choice, then Thornfield Main Line: `FIRST_OPENED`), and the address a newly chosen one opens at. Pure |
| `src/ui.js`, `src/settings.js` | The camera list, the train list and the settings panel (their frames are in `index.html`); the player's settings, kept in local storage, and the choice of a drive's drone variant (Sounds in the panel) |
| `src/main.js` | Scene setup, consist, controls, HUD, URL options (documented at the top) |
| `packs/<id>/` | Asset packs: `manifest.json` + `model.glb`, and an engine's `portrait.png` (the picture on its card) |
| `generators/` | `INSTRUCTIONS.md` (the pack contract) and one script per generated pack; `closing.mjs` closes a line that is not square; `thornfield-line.mjs` is the third world's line; `narrow-test-line.mjs` the gauge test line (`?scene=scene-narrow-test`); `mine-test-line.mjs` the mine test line (`?scene=scene-mine-test`); `couple-test-line.mjs` the coupling test line (`?scene=scene-couple-test`) |
| `tools/` | Dev tools: screenshots, importing and slimming third-party models (`import-prop.mjs` makes a slimmed GLB into a prop pack's model: scaled, turned, stood on the ground), measuring recordings (`measure_voice.py`), rendering our own sound (`voice-render.sh`), an engine's picture for its card (`portrait.sh`; `portraits.json` says which model each was made from), checks |
| `tools/route-curves.mjs` | Lists the curves and points a train meets from the start on the main or flat-out route, in the default line or a grown world; pure, used by the tests |
| `tests/`, `tools/tests/` | Automated tests (Node, under `tests/`): voices and drone plans, world grower, driving laws, atomic engine, pack checks, props, routes, signals, worlds, fleet, settings, sound drone, train parts, daylight, closing, run-world, steelworks, thornfield, changelog, touch, limits, breakdown, gauge (with the test line and the narrow bore), mine (its test line, cave, lamps, levers, views and map), the tests' own assert, the engine shed and its look, collection (the engine cards), portraits (the pictures on them), couple and wagons (wagons on plain track); and `tools/measure_voice.py` (Python, under `tools/tests/`) |
| `assets/` | Shared third-party assets, `CREDITS.md`, and `SOURCING.md` (how to find and bring in a third-party asset) |
| `memory/` | Shared agent memory (see above) |
| `docs/agents/` | Agent reference files split out of this one: track, the steelworks, grown worlds, engines, daylight, known gaps, useful URLs and checking |
| `serve.mjs` | Static dev server |
| `LICENSING.md`, `LICENSE`, `LICENSE-CC-BY-SA-4.0` | Which licence covers what: the program AGPL v3 only, our own packs and docs CC BY-SA 4.0, `voices/` CC0, third-party files as `assets/CREDITS.md` lists them. The public build carries all three |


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

GitHub's `main` (pushed only when the user asks) also deploys to Vercel at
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
The second world is `scene-steelworks` (see `docs/agents/steelworks.md`); the third is `scene-thornfield`
("Thornfield Main Line": see `docs/agents/track.md`, the paragraph on lines each way).

The panel also chooses, for the first world only, the engine on the first train, how many trains run
(up to eight: the engine's own list ends with the imported "Red Marten" on a goods train; nine once
started two in one block), and a bigger world's seed and length (settings `loco`, `trainCount`,
`grow`, `growLong`; "Start again with these" reloads without `loco`, `trains`, `world` and
`long`). `withChoices` in `src/worlds.js` puts them into the address's options where the address
says nothing, so `?loco=`, `?trains=`, `?world=` and `?long=` still win. Worked by a script in
headless Chrome (choices stored, the game opened again with them); not clicked by hand.


Useful URLs (every `?option`, places to stand, ways to start a train): `docs/agents/urls.md`.

## Checking your work

- `npm run test:all` — runs `npm test` (Node, every `tests/*.test.mjs`) and `npm run test:py` (Python through `uv`, `tools/measure_voice.py`). A test file imports `assert` from `tests/assert.mjs`, never `node:assert`: a failed comparison of a train or a piece of track written out by Node once took all the machine's memory and killed every agent. Run a test you are unsure of in a scope with a ceiling (`docs/agents/checking.md`, "A failing test must not take the machine with it").
- `node tools/check-voices.mjs` — checks the catalogue and prints whose voice each engine has; run it after changing `voices/` or the facts in `src/roster.js`.
- `node tools/check-layout.mjs [scene | path/to/module.mjs]` — compiles the default layout (or a scene's, or the `layout` a module exports) and fails if any track end is left open or nearly meets another, if two tracks foul each other, or on a gauge fault (a narrow-only piece where standard runs, a changer without the right gauge on a side).
- `node tools/check-signals.mjs` — fails if a signal post, gantry leg or ground disc stands within 2.3 m of any track.
- `node tools/run-world.mjs <scene pack id|default> <seconds> [trains]` — runs the trains with nothing drawn and prints clashes, calls at each stop and derailments as JSON.
- `tools/page-eval.sh '<query>' <script.js>` — runs a script inside the loaded game and prints what it returns (`game.run(seconds)` runs the trains, crane, shed and yard on; `game.clashes`): use it to check anything the state of a still cannot say.
- `tools/shed-checks/*.js` — scripts for `tools/page-eval.sh` that work Thornfield's engine shed; run them after changing `src/yard.js` or how trains ask for blocks. `tools/card-checks/card.js` works the engine card, `collection.js` beside it the collection, and `marks.js` the seal and an engine only seen (four addresses): run all three after changing `src/card.js` or `src/cards.js`. `tools/couple-checks/*.js` work the wagons on plain track.
- `tools/check-alone.sh` — checks that a vehicle whose pack says it does not couple is left alone.
- `tools/shot.sh <name> 'cam=side&warp=30'` — needs the dev server on :8123; saves `scratch/shots/<name>.png` and `<name>.page.png` and prints the train's state. Look at the image; do not report a visual change as working without doing so. Screenshots are stills: say so when motion or interaction has not been watched.
- `PORT=8124 tools/baseline.sh check` — makes the whole baseline afresh and compares each item. Every item must PASS; run it at the end of every task that changes `src/`.

`tools/shot.sh` and `tools/page-eval.sh` add `scene=scene-ashby-vale` to a query that names no scene, so every check and address in this file is still of the first world; in a browser, put `scene=scene-ashby-vale` in front of them (or pick Ashby Vale on the panel). `tools/shot.sh` and `tools/voice-render.sh` use the server on `$PORT` if set (a worktree runs its own: `node serve.mjs 8124`).

Sound cannot be heard by an agent, but it can be measured. After changing how exhaust, whistle or hiss is made, render it and measure it with the tool that measured the recordings (`tools/voice-render.sh`, `uv run tools/measure_voice.py`); it reports differences and judges nothing. Say that it was measured, not heard.

WebGL works in headless Chrome here with `--use-angle=vulkan --enable-features=Vulkan`.
Do not use `--virtual-time-budget` for screenshots: model and texture loads do not finish under it.

Details, tolerances and measured results: `docs/agents/checking.md`.

## Asset packs

`generators/INSTRUCTIONS.md` is the contract between generator and engine. Summary: metres,
+Y up, +Z forward along the track, rail-top at Y = 0, scale baked in, the engine draws the track.
Kinds so far: `kit` (the scenery of one kind of country for a grown world: props, scatter by the square kilometre and a hamlet; `kit-drylands`), `prop` (one third-party model with its own animation, stood about by a scene's
`packs` list; not generated), `scene` (a whole world: layout, stops, terrain and scenery props with placement
rules; default `scene-ashby-vale`, `?scene=none` for the plain built-in world), `train` (one vehicle, optional spinning wheelsets, a jackshaft: a wheelset marked so carries no rail wheels and turns with the wheels it is coupled to, steam rods, trucks that swing on
curves, exhaust outlets, machine parts: nodes that spin, rock or slide with the engine's machine state rather than with the wheels, and `glows`: root groups whose materials the engine clones per target and vehicle, lights from a machine state between an optional `above` threshold and 1, and may give an optional `halo` radius in metres for one soft nighttime sprite per mesh; and, on a vehicle that changes gauge, `gaugesM`: wheels that slide on their axles and the `gaugeParts` that move in with them (schema 1.5.0), and `lamps` for the driving lamps on a vehicle (schema 1.6.0)) and `stop`
(station or depot). An exhaust outlet's `type` is one of `steam` (puffs in time with the
wheels), `diesel`, `wisp`, `safety` (the safety valves: boiler blowing off, pile lift or vented pile steam), `plume` (a steady stream whose
strength follows the machine's draught: a turbine's chimney) or `gush` (a low white cloud at
starting, while the drain cocks are open). Trains call only at stops that serve their `service`. A train pack may say
`"couples": false`: the vehicle always runs alone, nothing is put behind it and a yard will not
couple wagons to it (give it `"service": "light"`, which calls nowhere).

Worked example (`packs/train-loco-atomic/manifest.json`, schema 1.6.0, Radium Queen; the
manifest excerpt is also in `generators/INSTRUCTIONS.md`): `moving` has `control_rods` (slide
`y` by `rods`, `travelM` 0.6) and `governor` (spin `y` by `pile`, `perMin` 120), both direct
root children; `glows` has eight `port_1`..`port_8`, each its own direct root child with its own mesh (one shared material in the GLB, which the
loader makes independent), `by: "pile"`, colour `#14b84c` (green) and `halo: 0.9`, plus one `fins` glow
`by: "pile"`, colour `#902411`, `above: 0.6` and no halo. Its two exhaust outlets are `safety`
(at `[0, 4.18, -1.58]`) and `wisp` (at `[1.31, 3.38, 5.1]`): no chimney, no `steam`, `plume`,
`gush` or `diesel`; the connecting rods supply the drain cocks and the synthesised beat-bearing
exhaust is muffled. The port faces are `Paint and masonry` (0) and the fins `Iron` (1), while
the cab slits are `Glass` (2) and the headlamp `Lamp glass` (4), with no `Molten` (5) or baked
emission on the machine-lit nodes: the cloned glow materials stay lit by day independently of
Sky's dusk rules, only the optional port halo fades with darkness, and neither a glow's sprite
nor its light falls on other meshes. Its four `rods` all name `wheelset_5`, `radiusM` 0.9 m,
which is exactly roster `facts.driverMm / 2000` (1800 / 2000) and the render page's
`rodRadiusM`; the voice render page checks only the first rod and gives its stand-in wheel that
rod's wheelset radius from the manifest (the roster's figure is the fallback, and what the
expected beat rate is worked out from), so the manifest and roster facts must agree. Beyond
300 m the lighter stand-in shows no glow or halo, and its machine parts stand still.

If the engine and the instructions disagree, fix both in the same change. `moveRod` in
`src/train.js` and the "Wheels and rods" section must always agree exactly.

Generated packs are reproducible: `node generators/<id>.mjs` rebuilds its two files in `packs/<id>/`
(`manifest.json` and `model.glb`) byte for byte. Change the generator and re-run it; never hand-edit a
generated `model.glb`. An engine's pack also holds `portrait.png`, the picture on its card, which no
generator makes and no manifest names: whoever checks the pack by eye runs `tools/portrait.sh <id>`
after every change to the model, and the engine's entry in `src/roster.js` needs `card`.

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

