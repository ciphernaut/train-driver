# Steelworks world, plan 1: the railway proved

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The steelworks district's whole railway running in the game with plain stand-in buildings: every service carrying its traffic by its own route, no clash, and the world selectable in the settings panel.

**Architecture:** A new scene pack `scene-steelworks` whose layout uses the existing layout format, plus the engine changes the layout needs: a scene names its trains, several lines of their own, a stop on raised track, land of the scene's own size, scatter in any kind of country. The plant, the real stop packs, the wagons and the scenery are plan 2 (written after this one is done, because its briefs depend on where things ended up).

**Tech Stack:** three.js, plain ES modules, no build step; Node's test runner (`npm test`); `tools/shot.sh` for stills.

**Spec:** `docs/superpowers/specs/2026-12-25-steelworks-world-design.md` (read it first; this plan covers engine changes 1, 2, 3, 5, 6, 7, 8 and the layout; change 4 and all generated packs are plan 2).

## Global Constraints

- Read `AGENTS.md` first and keep its hard rules: original work only, invented names, commit locally, never push, Python through `uv` only, nothing in the system temp directory (`scratch/`), stage files by name (other agents work in this repository).
- If the engine and `generators/INSTRUCTIONS.md` disagree, fix both in the same change. Each task that changes the layout format or a scene's manifest updates `generators/INSTRUCTIONS.md`, the comment at the top of `src/layout.js`, and `AGENTS.md` in its own commit.
- Ashby Vale, `?scene=none` and `?world=<seed>` behave exactly as before, in both track looks. After every task: `npm test`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs` pass, and `node generators/scene-ashby-vale.mjs` leaves `packs/scene-ashby-vale` unchanged (`git status`).
- Services in the district: `ore`, `coal`, `hot`, `slag`, `steel`, `passenger`, `breakdown`.
- Running lines use R144 and wider; works, yard and sidings may use the tight standard pieces.
- Points, signals and stops stand on level track (level at height counts once Task 4 is done). Nothing raised crosses the river.
- A visual change is not reported as working until its still has been looked at; say what was seen in stills only.

## Review Focus

Conditions the spec implies that no task below would otherwise test, most likely to bite first:

1. A world remembered in local storage whose pack is gone or fails to load: the game starts in Ashby Vale and forgets the choice, with no blank page. (Task 7)
2. `?service=freight`, `?loco=` or `?consist=` in the steelworks, where no stop serves `freight`: the train is made, runs round the main line calling nowhere, and nothing throws. (Task 2)
3. `?trains=1` and `?trains=99` in a scene that names its trains: one train; and all the scene's trains with no error. (Task 2)
4. `?world=5` with the steelworks, whose layout names no `grow`: the plain district loads and the console says why it was not grown. (Task 6)
5. A driven train taken by hand on to a line of another service (the high line, the works circuit) and into the raised stops: it runs, obeys signals, and comes back to the outer line. Cannot be tested headless by hand; run it headless with the points forced (`?points=`) and say it was not driven. (Task 6)

---

### Task 1: Checks and a headless run that take a scene

**Files:**
- Modify: `tools/check-layout.mjs`, `tools/check-signals.mjs`
- Create: `tools/run-world.mjs` (promote `scratch/world-test.mjs`, which already runs trains headless, if it is still there; otherwise write it from `src/train.js`, `src/signals.js`, `src/layout.js`)
- Test: `tests/run-world.test.mjs`

**Interfaces:**
- Produces: `node tools/check-layout.mjs [pack id]` and `node tools/check-signals.mjs [pack id]` (no argument: the default layout, as now; with one: `packs/<id>/manifest.json`'s `scene.layout`).
- Produces: `export async function runWorld({ layout, trains, seconds, points = {} }) -> { clashes: number, clashed: string|null, calls: { [stopName]: { [service]: number } }, derailed: string[] }` in `tools/run-world.mjs`, and the command `node tools/run-world.mjs <pack id|default> <seconds> [trains]` printing that as JSON and exiting 1 if `clashes > 0`. `trains` is the list Task 2 defines; until then the default line's built-in list.

- [ ] **Step 1:** Write `tests/run-world.test.mjs`: `runWorld` on `DEFAULT_LAYOUT` with two trains (one `passenger`, one `freight`) for 3,000 s gives `clashes === 0`, `calls['Ashby Vale'].passenger >= 2`, `calls['Millbrook Goods'].freight >= 2`.
- [ ] **Step 2:** Run `npm test`; the new test fails (no module).
- [ ] **Step 3:** Write `tools/run-world.mjs`; give both check tools the optional pack argument.
- [ ] **Step 4:** `npm test` passes; `node tools/check-layout.mjs scene-ashby-vale` prints "every end is joined".
- [ ] **Step 5:** Commit.

### Task 2: A scene names its trains

**Files:**
- Create: `src/fleet.js` (pure: no three.js, no DOM)
- Modify: `src/main.js` (about lines 199 to 275: the `others` list and the first train), `src/layout.js` (header comment), `src/shunt.js` or `src/main.js` where `service === 'freight'` gates yard trips
- Test: `tests/fleet.test.mjs`

**Interfaces:**
- Produces: layout key `trains: [{ name, service, locos: [pack id, ...], rake: [pack id, ...], at: <label>, alongM = 0 }]` and `shunt.service` (default `'freight'`): the service whose trains make yard trips.
- Produces: `export function planFleet(layout, params: URLSearchParams, lapM: number) -> [{ name, service, locos, rake, label, alongM }]`. With no `layout.trains` it returns exactly what `main.js` builds today for the same parameters (move that logic in unchanged). With `layout.trains`: its entries in order, capped by `?trains=` (default: all of them, **the spec's eight**), `?loco`, `?consist`, `?service` replacing fields of the first entry only when given.
- `main.js` calls `planFleet` and makes each train with the existing `makeTrain`; the cameras open on the first.

- [ ] **Step 1:** Write `tests/fleet.test.mjs`: (a) default layout, no parameters: two trains, first `passenger` with `train-loco-pacific` first in `locos`; `service=freight`: first is `freight`; `world=1`: four; `trains=99`: seven; (b) a layout with three `trains` entries: no parameters gives those three in order; `trains=1` gives the first only; `trains=99` gives three; `loco=train-loco-saddle` changes only the first entry's `locos`; `service=freight` gives a first train of service `freight` with the entry's rake (Review Focus 2, 3).
- [ ] **Step 2:** `npm test` fails.
- [ ] **Step 3:** Write `src/fleet.js`; switch `main.js` to it; make the yard-trip gate read `track.layout.shunt?.service || 'freight'`.
- [ ] **Step 4:** `npm test` passes. `tools/shot.sh fleet 'trains=4&warp=600'`: state shows four trains with the same names and duties as before the change (compare with `git stash` or a still taken first), `clashes` 0.
- [ ] **Step 5:** Document `trains` and `shunt.service` (INSTRUCTIONS "kind: scene", `src/layout.js` header, `AGENTS.md`). Commit.

### Task 3: Several lines of their own

**Files:**
- Modify: `src/layout.js` (about line 238: `high`), `src/train.js` (about lines 241, 303 to 320, 693: `highTurn`, `_pick`)
- Test: `tests/routes.test.mjs`, fixture `tests/fixtures/two-lines.mjs`

**Interfaces:**
- Consumes: `runWorld` (Task 1), `trains` (Task 2).
- Produces: `high` may be one object (as now) or a list of `{ points: [labels], service, every = 2 }`: a train of that service takes those points on every `every`-th call (`every: 1` means always). The default line's `high` is unchanged and behaves the same.
- Finding to record in the commit message and `AGENTS.md`: what the existing "towards the next stop I serve" routing does unaided on a loop off a loop, and so which of the district's junctions need a `high` entry and which need nothing.

- [ ] **Step 1:** Write the fixture: a small double-track rectangle with (i) a loop off the outer line holding a stop that serves `ore` and one that serves `coal`, (ii) a second line leaving the outer line later, rising to 26 studs, level for 40 pieces with nothing on it yet, and coming down to rejoin, listed as `high: [{ points, service: 'ore', every: 1 }, { points, service: 'coal', every: 1 }]`, (iii) a station on the main line serving `passenger`. Three trains, one per service.
- [ ] **Step 2:** Write `tests/routes.test.mjs`: the fixture compiles with nothing open; `runWorld` for 4,000 s: `clashes === 0`; the ore and coal trains each call at their stop at least three times; the passenger train never has the second line's blocks (add `visited: { [trainName]: string[] }` of block ids to `runWorld`'s result for this); the default layout still sends a `freight` train over its high line every other call (assert on `visited`).
- [ ] **Step 3:** `npm test` fails. Run the fixture once with no `high` entries at all and note what the trains do: that is the finding.
- [ ] **Step 4:** Implement the list form and `every`.
- [ ] **Step 5:** `npm test` passes. Document. Commit.

### Task 4: A stop on raised level track

**Files:**
- Modify: `src/viaduct.js` (leave a gap), `src/stops.js` (`buildStop`), `src/main.js` (clearings, signals near stops unchanged), `src/world.js` only if the ground clearing needs the stop's height
- Test: extend `tests/routes.test.mjs`; still by `tools/shot.sh`

**Interfaces:**
- Produces: a stop whose label is on track with `h0 === h1 > 0` is allowed. `stop.railHeightM` (metres of its rails over the ground there, 0 on the level) is set by `buildStop`. `buildViaduct` draws nothing within `stop.lengthM / 2` of such a stop's middle (the stop pack brings its own legs; its brief will give `railHeightM`). The built-in placeholder for a raised stop is a plain trestle of that height and length so plan 1 has something to see: `placeholder(type, railHeightM, lengthM)`.
- A stop on a gradient (`h0 !== h1`) throws at compile time with the stop's name.

- [ ] **Step 1:** Add to the fixture a stop serving `ore` on the level part of the raised line; test: the ore train calls there at least three times, `clashes === 0`; a layout with a stop on the climbing pieces throws an error naming the stop.
- [ ] **Step 2:** `npm test` fails. Implement.
- [ ] **Step 3:** `npm test` passes. Serve the fixture as a throwaway scene under `scratch/` is not possible (the server forbids `scratch/` to other machines only; local is fine): load it with a temporary `?scene=` pack in `packs/scratch-two-lines/` that is **not committed**, take a still from the side of the raised stop, and look: trestle under the stop, viaduct either side, no arch through the trestle, the train standing on it. Delete the temporary pack.
- [ ] **Step 4:** Document (INSTRUCTIONS: stops, raised track; `AGENTS.md` Track). Commit.

### Task 5: Land of a scene's own size, and scatter in any kind of country

**Files:**
- Modify: `src/main.js` (about line 149), `src/scene.js` (about lines 120 to 144), `src/world.js` (about line 578 if `arid` must carry the kind), `generators/INSTRUCTIONS.md`
- Test: `tests/grow.test.mjs` stays green; stills

**Interfaces:**
- Produces: `terrain.sizeM: [eastWest, northSouth]` in a scene manifest; a grown world's own `sizeM` still wins. The 2,400 m rule in the instructions becomes: the layout lies inside the land, 100 m from its edge.
- Produces: a scatter rule's `on` may be any `kind` named in `terrain.countries`; it behaves as `dry` does now (drawn from those patches, fine clumps), and the scene's ordinary rules stay out of every country.

- [ ] **Step 1:** Take stills first, to compare: `tools/shot.sh dry-before 'world=3&go=dry'` (or the `at=` that showed the dry halt before).
- [ ] **Step 2:** Replace the three `'dry'` tests in `src/scene.js` with "is a country kind of this ground"; read `terrain.sizeM` in `main.js`.
- [ ] **Step 3:** Same still again: the dry country has the same scatter (the `scenery` counts in the printed state are equal). `npm test` passes.
- [ ] **Step 4:** Document. Commit.

### Task 6: The district's layout, with stand-in stops and all trains running

**Files:**
- Create: `generators/scene-steelworks.mjs` (writes `packs/scene-steelworks/manifest.json` and a minimal `model.glb` through `generators/pack.mjs`: one prop, a boundary post, so the pack loads; plan 2 replaces the scenery), `packs/scene-steelworks/`
- Test: `tests/steelworks.test.mjs`

**Interfaces:**
- Consumes: everything above.
- Produces, for plan 2 to stand buildings at (these labels and stop names are the contract; names are invented, checked by a web search not to be a real works, company or another game's place, and listed in the commit message):

  | Label | Stop (`type`, `serves`) | Where |
  |---|---|---|
  | `oreMine` | depot, `ore` | mines branch |
  | `coalMine` | depot, `coal` | mines branch |
  | `oreBunkers` | depot, `ore` | high line, raised, over the works |
  | `coalBunker` | depot, `coal` | high line, raised, beside the coke ovens |
  | `powerStage` | depot, `coal` | loop off the outer line |
  | `castHouse` | depot, `hot` and `slag` | works circuit |
  | `steelShop` | depot, `hot` | works circuit |
  | `slagBank` | depot, `slag` | works circuit |
  | `mills` | depot, `steel` | loop off the outer line |
  | `wharf` | depot, `steel` | loop off the outer line, by the river |
  | `exchange` | yard, `trip` | the yard's reception road |
  | `town` | station, `passenger` | main line (existing station pack) |
  | `halt` | station, `passenger` | main line by the works |
  | `craneRoad` | depot, `breakdown` | works siding off the outer line |

  Every stop but `town` has no `id` yet (the engine's placeholders stand in).
- The plan of the district is in the spec ("The district on the plan"): works outside the loop to the south, river through the loop's east and south sides and then west along the works, the high line from the outer line near the mines across the middle to the works. `terrain`: `sizeM` about `[3400, 2600]`, one river, a hill with a tunnel on the mines branch, a town patch at `town`, a country `kind: "works"` over the works (ground `#4a4744`, `#5c564f`), the built-in hills otherwise. Trains: eight, per the spec's table (two `ore` behind the Garratt, two `coal`, one `hot` and one `slag` behind the saddle tank, one `steel`, one `passenger`), started in different blocks, and the crane.

Build it in this order, compiling after each (`node tools/check-layout.mjs scene-steelworks`) and committing each that closes:

- [ ] **Step 1:** Write `tests/steelworks.test.mjs`: the manifest's layout compiles with `open` and `misses` empty; every label in the table exists; every stop in the table exists with those `serves`; `oreBunkers` and `coalBunker` have `railHeightM >= 7.4`; the river's points keep 75 m from all track except at two crossings of plain level straight track; `runWorld` with the layout's trains for 8,000 s gives `clashes === 0`, no train derailed, and every stop in the table called at by each service it serves at least twice. It fails (no pack).
- [ ] **Step 2:** Main line and outer line right round with crossovers, `fast` and `rejoin`, `town` and `halt`, and the river with its two crossings. Still from above (`?at=` high, pitched down) and of one bridge.
- [ ] **Step 3:** The mines branch (loop off the outer line, tunnel, `oreMine`, `coalMine`), and the high line (`high` entries for `ore` and `coal`), with `oreBunkers` and `coalBunker`. Run `ore` and `coal` trains only for 4,000 s.
- [ ] **Step 4:** The depots on loops off the outer line: `powerStage`, `mills`, `wharf`, `craneRoad`; the exchange yard (`shunt`, `shunt.service: 'steel'`, `exchange`).
- [ ] **Step 5:** The works circuit: a closed loop holding `castHouse`, `steelShop`, `slagBank`, joined to the outer line at one set of points. The `hot` and `slag` trains start on it. If two trains cannot share the circuit under block working without stopping each other for good, give it a passing loop; say what was needed.
- [ ] **Step 6:** `layout.trains`; the whole test passes. Then the browser: `WAIT=600 tools/shot.sh steel-run 'scene=scene-steelworks&warp=6000'`: `clashes` 0. And `?world=5`: loads un-grown with a console note (Review Focus 4; add the note in `main.js` where `grow` is called). And Review Focus 5: `runWorld` with a `passenger` train and `points` forcing it over the high line and round the works circuit: no clash, it returns to the outer line.
- [ ] **Step 7:** Stills, looked at, in both track looks: the district from above, the high line over the main line, a raised stop with a train on it, a river bridge, the works circuit, the yard, the map (`?menu=map`). Note the triangle count and load time for plan 2's budget.
- [ ] **Step 8:** `AGENTS.md`: a "The steelworks" section (what the district is, its services, labels, what is stand-in) and Known gaps. Commit.

### Task 7: Choosing a world

**Files:**
- Create: `src/worlds.js` (`export const WORLDS = [{ id: 'scene-ashby-vale', name: 'Ashby Vale' }, { id: 'scene-steelworks', name: <its displayName> }]` and `export function chosenWorld(params: URLSearchParams, stored: string|null) -> string`)
- Modify: `src/settings.js` (a `world` setting, default `''`), `src/ui.js`, `index.html` (a "World" section at the top of the settings panel), `src/main.js` (where `loadScene` is called)
- Test: `tests/worlds.test.mjs`

**Interfaces:**
- `chosenWorld`: `?scene=` wins (including `none`); else the stored id if it is in `WORLDS`; else `scene-ashby-vale`.
- Choosing a world in the panel stores it and reloads the page at the same address without `scene`, `world`, `at`, `s` and `go` parameters. If the chosen pack fails to load, `main.js` clears the stored choice and loads `scene-ashby-vale` (Review Focus 1).

- [ ] **Step 1:** `tests/worlds.test.mjs`: the four cases of `chosenWorld` (URL wins, `none`, stored and known, stored and unknown). Fails.
- [ ] **Step 2:** Implement; the panel lists the worlds with the current one marked.
- [ ] **Step 3:** `npm test` passes. `tools/shot.sh world-menu 'menu=settings'`: the section is there and Ashby Vale is marked; same with `scene=scene-steelworks`. Force the failure once by storing an unknown-but-listed id (temporarily add a bogus entry to `WORLDS`), see Ashby Vale load, remove it.
- [ ] **Step 4:** Document (`AGENTS.md`: Running, Layout table). Commit. Say in the report that the panel was seen in stills and never clicked.

### Task 8: Hand back

- [ ] **Step 1:** `npm run test:all`; both checks for both worlds; `node generators/scene-ashby-vale.mjs` and `node generators/scene-steelworks.mjs` leave their packs unchanged.
- [ ] **Step 2:** Update `TODO.md`: plan 1 done; plan 2 (plant, stop packs, wagons, scenery, budgets: spec engine change 4) to be written next from the labels and the measured triangle count; the later projects from the spec.
- [ ] **Step 3:** Report to the user: the address to open, what runs, what is stand-in, what was seen in stills only, and anything the layout could not do as the spec drew it.
