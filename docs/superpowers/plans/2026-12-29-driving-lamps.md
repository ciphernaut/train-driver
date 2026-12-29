# Driving Lamps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An engine's light at night comes from the lamps modelled on it (none, one or several), of a kind that suits it, in place of the ball that floats ahead of every train.

**Architecture:** A pack lists its `lamps`. A new pure module, `src/lamps.js`, holds the kinds of lamp, reads and checks a pack's list, and turns a train into a plan of glows and beams. `Sky.trainLamps` (`src/sky.js`) draws that plan: a sprite on each glass and up to three spot lights. Astra then surveys each engine pack and writes its lamps in.

**Tech Stack:** three.js, plain ES modules, no build step; Node tests (`tests/*.test.mjs`, `assert` from `tests/assert.mjs` only); headless Chrome stills (`tools/shot.sh`).

**Spec:** `docs/superpowers/specs/2026-12-29-driving-lamps-design.md`. Read it, and `AGENTS.md`, before any task.

**Who builds:** each task is given to a Paseo agent on `codex/gpt-6.3-astra` in the worktree on branch `driving-lamps`, serving on port 8124. Claude reviews each task's diff and looks at every still before the next begins.

## Global Constraints

- Original work only; nothing fetched from outside in this change.
- No model geometry changes: a survey task adds a `lamps` field and nothing else. No lamp is added to a model that has none.
- A generated pack is changed in its generator and rebuilt (`node generators/<id>.mjs`), never by hand; an imported pack's manifest is edited by hand with a line added to `provenance.changes`.
- Tests import `assert` from `tests/assert.mjs`, never `node:assert`.
- Python through `uv` only; no system temp directory, use `scratch/`.
- Engine and docs agree in the same commit: `generators/INSTRUCTIONS.md`, `docs/agents/daylight.md`, `docs/agents/engines.md`, `docs/agents/known-gaps.md`, the `AGENTS.md` layout table (file stays under 30,000 bytes).
- A change the player would notice goes into `src/changelog.js` in the same commit (one line, a new `v`).
- Commit locally after each task once checked. Never push.
- Pack axes: metres, +Y up, +Z forward, rail-top at Y = 0. A vehicle's own +X is the way it faces: pack `[x, y, z]` is vehicle-local `(z, y, -x)`.
- Schema with `lamps`: `1.6.0`.

## Review Focus

- A manifest with nonsense in `lamps` (not a list, `at` of two numbers, an unknown `kind`, a string for `sizeM`): the pack still loads, the bad lamp is left out with one console warning, the rest burn.
- A train of one vehicle with no lamps (a box vehicle, the placeholder): no glow, no beam, no error, by night and in a mine.
- A vehicle that leaves the train list while lit (an engine going on shed), or a train that changes hands: its glows go out and the three beams move to the new train with none left burning.
- The setting changed while the game runs, at night: the beams change at once, and nothing stays lit from the other mode.
- A derailed train, and a train with `lampsOut`: beams at nothing, glows out, and both come back when the state clears.

---

### Task 1: `src/lamps.js`, the kinds and the plan

**Files:**
- Create: `src/lamps.js`, `tests/lamps.test.mjs`

**Interfaces (produced):**

```js
/** kind → { colour: '#rrggbb', reachM, power, flicker: 'none' | 'waver' | 'arc' } */
export const KINDS;      // oil, acetylene, electric, arc, sealed
export const MAX_BEAMS = 3, ONE_BEAM_MAX = 170, DEFAULT_SIZE_M = 0.25;
/** Reads a pack's `train` block: `lamps`, or the old `headlamp` as one lamp. Tolerant.
 *  → { lamps: [{ at: [x, y, z], kind, sizeM, colour, reachM, power, flicker }], problems: string[] } */
export function takeLamps(train);
/** Strict, for the pack check: the same reading, any problem thrown as an Error. → the lamps */
export function checkLamps(train);
/** vehicles: [{ lamps, lengthM }] in train order, lamps as takeLamps gives them.
 *  → { glows: [{ vehicle, at, sizeM, colour, level }],
 *      beams: [{ vehicle, at, colour, reachM, power, flicker }],
 *      tail: { vehicle, at, sizeM } | null } */
export function lampPlan(vehicles, { mode = 'each', out = false } = {});
/** How much of a lamp's glow is seen, by the cosine between the lamp's forward and the line
 *  from lamp to camera: 1 from ahead, 0 from behind. */
export function glowFade(cos);
```

Starting figures (power is a spot light's intensity at full dark):

| kind | colour | reachM | power | flicker |
|---|---|---|---|---|
| oil | `#ffe2a8` | 60 | 40 | waver |
| acetylene | `#f4ffe6` | 110 | 80 | none |
| electric | `#fff0c8` | 150 | 120 | none |
| arc | `#dfe9ff` | 180 | 170 | arc |
| sealed | `#ffffff` | 220 | 170 | none |

Rules of `lampPlan`:
- `k` is the first vehicle with any lamps. None: `glows` and `beams` empty. `out`: all empty, `tail` null.
- `k === 0`: each lamp a glow at `level` 1 and a beam at its `power`.
- `k > 0`: the engine's lamps at `level` 0.5 and half `power`; one lamp more on vehicle 0 at `[0, 1.3, lengthM / 2]`, with lamp 0's kind, colour, reach and size, `level` 0.5 and half of lamp 0's `power`.
- `mode: 'each'`: while there are more than `MAX_BEAMS` beams, the two nearest on one vehicle become one at their middle, powers added, the colour, reach and flicker of the stronger.
- `mode: 'one'`: one beam, from the middle of the lamps of the foremost lit vehicle, powers of all added and capped at `ONE_BEAM_MAX`, colour, reach and flicker of the strongest. Glows are as in `'each'`.
- `tail`: on the last vehicle at `[0, 1.25, -lengthM / 2]`, `sizeM` 0.18.
- `takeLamps`: `at` three finite numbers; `kind` in `KINDS` (missing: `oil`); `sizeM` 0.05 to 1 (missing: `DEFAULT_SIZE_M`); `colour` `#rrggbb` and `reachM` above 0 and at most 300 override the kind's; unknown keys are a problem. A bad lamp is left out and named in `problems`. Old `headlamp` `{ at, colour, reachM, arc }`: one lamp, `arc` if `arc: true` else `oil`. `lamps` wins if both are there.
- `glowFade`: 1 at `cos >= 0.2`, 0 at `cos <= -0.1`, straight between.

- [ ] **Step 1: Write the failing tests** in `tests/lamps.test.mjs`, one `test()` each:
  - the kinds: the five names, powers rising oil < acetylene < electric < arc <= sealed, every colour `#rrggbb`
  - `takeLamps`: a good list of two; defaults filled; overrides kept; each kind of nonsense in the Review Focus's first line leaves that lamp out with one problem and keeps the others; `lamps` not a list gives none and one problem; no field at all gives none and no problem; the gyro's old `headlamp` `{at:[0,1.663,3.75],colour:'#dfe9ff',reachM:180,arc:true}` gives one `arc` lamp with that colour and reach
  - `checkLamps` throws on each of those and returns the lamps for a good list
  - `lampPlan` with 0, 1, 2, 3 and 5 lamps on vehicle 0, `mode` `'each'`: glows 0, 1, 2, 3, 5; beams 0, 1, 2, 3, 3; the sum of beam powers equals the sum of lamp powers
  - the same with `'one'`: beams 0, 1, 1, 1, 1; power `min(sum, 170)`; `at` the mean of the lamps
  - an engine with two oil lamps behind two wagons: three glows, all `level` 0.5, one on vehicle 0 at `[0, 1.3, lengthM/2]`; beam powers 20, 20 and 20; `'one'`: one beam on vehicle 0, power 60
  - `out: true`: nothing, `tail` null; otherwise `tail` on the last vehicle
  - a train of one vehicle without lamps: no glows, no beams, a tail
  - `glowFade(1) === 1`, `glowFade(-1) === 0`, `glowFade(0.05) === 0.5`
- [ ] **Step 2:** `node --test tests/lamps.test.mjs` fails: the module is not there.
- [ ] **Step 3:** Write `src/lamps.js`. Pure: no three.js, no DOM.
- [ ] **Step 4:** `node --test tests/lamps.test.mjs` passes; `npm test` passes.
- [ ] **Step 5:** Commit: "Lamps: the kinds of driving lamp and the plan of a train's glows and beams".

### Task 2: the pack contract

**Files:**
- Modify: `generators/pack.mjs` (the `headlamp` check near line 159, `pickSchemaVersion` near line 406), `generators/INSTRUCTIONS.md` ("Head lamp and seats", the kinds of pack summary), `generators/train-loco-gyro.mjs:439`, `src/train.js` (where a pack's `glows` are loaded, near line 254), `AGENTS.md` (layout table row for `src/lamps.js`, the schema number in "Asset packs")
- Test: `tests/lamps.test.mjs`, the pack-check tests that name `headlamp` or `1.5.0`

**Interfaces:**
- Consumes: `takeLamps`, `checkLamps` (Task 1).
- Produces: `v.userData.lamps` is taken by the old sprites today: the loader sets **`v.userData.lampSpec`** (the `lamps` array `takeLamps` gives, `[]` when none) on every vehicle, pack-made or built-in; `pickSchemaVersion` gives `'1.6.0'` when `details.lamps !== undefined`.

- [ ] **Step 1: Failing tests:** `pickSchemaVersion(true, { lamps: [] }) === '1.6.0'` and unchanged for every case it has today; the strict pack check throws on a `lamps` entry with an unknown key and on a manifest with both `lamps` and `headlamp`; a vehicle made by the loader from a manifest with two lamps has `userData.lampSpec.length === 2`, one with a bad lamp has the good ones and one `console.warn`, a built-in box vehicle has `[]`.
- [ ] **Step 2:** Run them; they fail.
- [ ] **Step 3:** Implement. The strict check calls `checkLamps`; `headlamp` stays accepted by the loader only (through `takeLamps`), and the strict check refuses it with "headlamp is now lamps". The gyro's generator gives `lamps: [{ at: [0, 1.663, 3.75], kind: 'arc', sizeM: <its glass's width from the generator's own numbers> }]`; run `node generators/train-loco-gyro.mjs` twice and see the two files byte for byte the same both times.
- [ ] **Step 4:** Rewrite "Head lamp and seats" in `generators/INSTRUCTIONS.md`: the `lamps` list, the table of kinds with one line on which engines each suits, "an engine without the field is dark", and that every new engine still gets at least one lamp (`memory/night-driving-lights.md`).
- [ ] **Step 5:** `npm run test:all` passes. Commit: "Packs say where their driving lamps are (schema 1.6.0)".

### Task 3: Sky draws the plan

**Files:**
- Modify: `src/sky.js` (the constructor's `beam`, `headLook`, `tailLook`; `trainLamps`), `src/main.js:900` and its URL options comment at the top, `src/settings.js` (`DEFAULTS`), `src/ui.js` and `index.html` (the panel, beside the time of day; follow how `signals` is done), `src/changelog.js`, `docs/agents/daylight.md`, `docs/agents/urls.md`, `docs/agents/known-gaps.md`
- Test: `tests/train-parts.test.mjs` (every `trainLamps` test), `tests/settings.test.mjs`

**Interfaces:**
- Consumes: `lampPlan`, `glowFade`, `v.userData.lampSpec`.
- Produces: `sky.trainLamps(trains, mine, camera)` (`camera` may be absent: no fade); `sky.beams` (three `THREE.SpotLight`); `sky.setBeams(mode)`; the setting `beams: 'each'` (`'each' | 'one'`); `train.lampsOut` (boolean, read each frame); `?lampsout=1` sets it on the player's train; `?beams=one|each` wins over the setting for a visit.

Behaviour:
- A sprite for each glow of the plan, a child of its vehicle at the lamp's place, `3 × sizeM` across, the lamp's colour, opacity `level × min(1, dark × 1.6) × glowFade(cos)`; `depthTest` on. Sprites are made once a vehicle and remade only when its plan changes (it stops or starts leading, the mode changes). The tail is the same at `3 × 0.18` m, red `#ff2a1a`, with no fade.
- Three spot lights always made. `'each'`: all three in the scene, those without a beam at intensity 0. `'one'`: two have `visible = false`. Each beam: from the lamp's place, aimed `reachM × 0.45` ahead on the rail level as now, `distance` its reach, intensity `power × min(1, dark × 1.6) × flicker`, 0 below `dark` 0.08, when derailed, or with `lampsOut`. `arc` flicker is today's formula; `waver` is a third as deep and slower.
- Halos of a pack's `glows` are untouched.
- No glow or beam anywhere for a vehicle whose train has `lampsOut`.

- [ ] **Step 1: Rewrite the tests** that assert the old head and tail sprites and the single `beam`, and add: one sprite a lamp at the lamp's vehicle-local place and size; none on a vehicle without lamps; an engine behind wagons shows half-level glows and one on the leading wagon; each line of the Review Focus from the second on as a test of its own (a vehicle leaving the list, the mode changed between two calls, `lampsOut` set and cleared, `derailed`); `'one'` leaves exactly one light visible; `DEFAULTS.beams === 'each'` and a stored `'one'` is kept while a stored `'two'` is not.
- [ ] **Step 2:** Run them; they fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm run test:all` passes. With `node serve.mjs 8124` running, take and look at stills at `time=22`: the gyro from front three-quarters, the gyro from the desk, `beams=one`, `lampsout=1`, and a goods train propelled if a world has one (else a script through `tools/page-eval.sh` that puts the engine last). Look at each: a glow on the glass, none in the air, none through the body from the cab.
- [ ] **Step 5:** Docs and one changelog line ("Night: each engine's light now comes from its own lamps; some engines are dark"). Commit: "The light of a train comes from its lamps: a glow on each glass and a beam from each".

### Task 4: the survey of the generated engines

**Packs:** `train-loco-atomic`, `-garratt`, `-pacific`, `-prop`, `-saddle`, `-steampunk`, `-turbine`, `train-crane-steam` (`train-loco-gyro` was done in Task 2; check it again by its stills).

**Files:** `generators/<id>.mjs` and the rebuilt `packs/<id>/manifest.json` of each; `docs/agents/engines.md`.

For each pack, one at a time:

- [ ] Take day stills from the front and front three-quarters (`tools/shot.sh`, `loco=<id>`; `docs/agents/urls.md`) and look at them. List every forward driving lamp the model shows.
- [ ] Find each in the generator (`Lamp glass`, finish 4) and take the middle of its glass and its width from the generator's own numbers. A lamp that faces back or sideways, a cab light or a gauge lamp is not a driving lamp.
- [ ] Choose the kind from the engine's facts in `src/roster.js`, its look and its period: `oil` for a Victorian or small works engine, `acetylene` for a turn-of-the-century one, `electric` for a later steam or turbine engine, `arc` for the scientific-romance ones, `sealed` for a diesel or modern unit. A themed colour only where the model's lamp is plainly that colour.
- [ ] Add `lamps` to the generator's `train` block, rebuild, see `model.glb` unchanged byte for byte (`git status` shows the manifest only) and the manifest at schema 1.6.0. No lamp on the model: no `lamps`, and the engine goes on the dark list.
- [ ] Night stills at `time=22`, front three-quarters and from the desk. Look: each glow sits on its glass; nothing of the model stands in a beam's way.
- [ ] One commit a pack: "<Name>: her driving lamps (<kind>, <n>)" or "<Name>: no driving lamp; dark".

Then a table in `docs/agents/engines.md`: engine, lamps, kind, the one-line reason; and the dark list.

### Task 5: the survey of the imported engines

**Packs:** `train-loco-soviet`, `train-loco-works-tank`, `train-br01`, `train-cc0-transit-01`, `train-placeholder`.

**Files:** `packs/<id>/manifest.json` of each (hand-written); `docs/agents/engines.md`.

As Task 4, except:

- [ ] A lamp's place is measured from the model: load `packs/<id>/model.glb` in Node (as the pack check does), find the lamp's meshes by eye from the stills and by name or material, and take the centre and width of the glass's bounding box in the pack's axes. Where the lamp is no mesh of its own, read the place off two square-on stills (front and side) against the model's known length and height, and say in the commit that it was read off stills.
- [ ] Add a line to the manifest's `provenance.changes`: "lamps: places measured from the model, <date>". Set `schema` to `1.6.0`.
- [ ] The kind goes by the real class the model is of (its `provenance` and `src/roster.js` say which).

### Task 6: the whole checked, and the report

- [ ] `npm run test:all`; `node tools/check-layout.mjs`; `node tools/check-signals.mjs`; `tools/check-alone.sh`.
- [ ] The cost: a script for `tools/page-eval.sh` in Thornfield at `time=23`, the median of 300 frames each with `beams=each`, `beams=one` and `lampsout=1`, written into `docs/agents/known-gaps.md` as measured on this machine in headless Chrome.
- [ ] `PORT=8124 tools/baseline.sh check`. Night items differ by design: look at each old and new pair, then remake those items only; every other item must PASS untouched.
- [ ] `docs/agents/known-gaps.md`: what was seen in stills only (no motion watched, the flicker not seen), the dark engines, that `lampsOut` leaves lit windows and lamp faces.
- [ ] A fresh reviewer reads the whole branch against the spec (`superpowers:requesting-code-review`).
- [ ] Merge `driving-lamps` into `master` once green. Report to the user: each engine's lamps and kind, **which engines are dark**, the frame figures, and what was not watched moving.
