# Odd Engines 1: Shared Work and the Propeller Trolley Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The engine gains machine state, machine parts in train packs, a driving law per kind of drive and continuous voices, and the propeller trolley `train-loco-prop` ("Gadfly") is the first engine to use all four; every existing engine looks, sounds and drives exactly as before.

**Architecture:** Everything that can be decided without three.js or the DOM goes into pure modules tested in Node: a new `src/drive.js` (laws, machine state, how a machine part moves, the check on a pack's `moving` list) and `src/voices.js` (what a continuous voice plays). `src/train.js` and `src/sound.js` only ask them and move nodes. A law, a voice and a pack flag are each one table entry, so plans 2 and 3 add rows, not branches.

**Tech Stack:** Plain ES modules (no build step), three.js, Web Audio (`OfflineAudioContext` for renders), `node --test`, headless Chrome through `tools/shot.sh` and `tools/voice-render.sh`, Python through `uv`.

**Spec:** `docs/superpowers/specs/2026-12-25-odd-engines-design.md`, section "Order" item 1. Read it first; this plan argues from it. Also `AGENTS.md`, `generators/INSTRUCTIONS.md`, `memory/sound-by-ear.md`, `memory/accidents-wanted.md`.

**Revised** after a critique (Astra, six blocking issues, all checked against the code and accepted): the law now gets the trolley to the fast line, the baseline is taken with the world held still, the work is one chain in one worktree, a wrong variant name no longer rebuilds the sound every frame, the proof that old engines are unchanged covers wheels, rods, trucks, pictures and a mixed render, and the trolley's runs say where it must be.

## Global Constraints

- One worktree, one branch, strictly in task order 1 to 9: branch `odd-engines-1` off `master` at `.claude/worktrees/odd-engines-1`, `npm install` there, its own server `node serve.mjs 8124`; every `tools/*.sh` call is prefixed `PORT=8124`. No two tasks run at once: they share files, the git-ignored baseline in `scratch/` and the port.
- Master is moving. Another session is changing `index.html`, `src/cameras.js`, `src/main.js` and `src/map.js`, and since this plan was first written master has also changed `src/sound.js`, `src/settings.js`, `src/ui.js` and `tools/measure_voice.py`. This plan never edits `index.html`, `src/cameras.js` or `src/map.js`. It edits `src/main.js` in tasks 1, 3, 5 and 9 only, one to four lines each, named there. Do not reformat or move anything else in a file master is changing.
- Do not rebase unless a task cannot go on without something master has since committed, and then only onto committed master. After a rebase the baseline is void: make it again from the rebased Task 1 commit (`git worktree add scratch/base-wt <that commit>`, link `node_modules` into it, serve it on port 8125, `PORT=8125 tools/baseline.sh record` there, copy its `scratch/baseline/` over, remove the worktree), then run `tools/baseline.sh check` on the branch before any further work.
- Existing engines look, sound and drive exactly as before. Task 1 builds the proof (`tools/baseline.sh`); tasks 3, 4, 5, 7 and 9 each end with `PORT=8124 tools/baseline.sh check` printing PASS for every item. Never edit an existing test to make it pass.
- Commit locally after each task. Never push, deploy or publish.
- Python through `uv` only. Never the system temp directory: use `scratch/`.
- Original work only. The trolley must not look like the television rail-zeppelin character; its only source is the description of the 1931 Prop-Draisine in the spec.
- No recordings: every new sound is synthesised. No agent can hear: say "measured, not heard".
- Roster figures say which are published and which are estimates. For the trolley every figure is an estimate.
- `generators/INSTRUCTIONS.md` and `AGENTS.md` change in the task that makes each thing true. If the engine and the instructions disagree, fix both in that task.
- Generated packs are reproducible: never hand-edit a `model.glb`. Changing `generators/pack.mjs` must leave every existing pack byte for byte the same.
- Do not read or print `.env`. Do not stop or reconfigure other workloads on the machine.

## Review Focus

Inputs the spec implies and a person will meet; each has a test in the task named.

1. A pack whose `moving` names a node that is not in the model, or a `by` the engine does not know yet (`pile` before plan 3): that part is left out with one `console.warn`, the vehicle loads and runs, nothing throws (Task 2 `checkMoving` tests; Task 4 loader rule and scratch pack).
2. A roster entry, or a player's stored change, with a `drive` the engine does not know: it runs on the piston law and has no continuous voice (Task 2 `handPull` test; Task 6 `dronePlan` test).
3. A voice variant that does not exist (an old value in local storage, `?try=prop:nope`): the default plays, and the sound is built once, not every frame (Task 6 `droneVariant` test; Task 7 tests).
4. The player drags the trolley's card to any corner of `RANGE` (1 t, 20 kW, 1 kN, 20 or 250 km/h, overdrive on): the pull is finite, never negative, and nothing at or above top speed (Task 2 sweep test).
5. `update(0)` at load, and a long frame of 0.1 s: machine states stay finite and within 0..1, and a part's angle never jumps by more than its rate allows (Task 2 tests).

---

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `tools/baseline.sh`, `tools/same-state.mjs`, `tools/same-picture.py` (new) | Record what existing engines do, and check it again | 1 |
| `tools/voice-test.html`, `tools/voice-render.sh` | Seeded renders, a mixed render (1); the `drone` part (7) | 1, 7 |
| `src/drive.js`, `tests/drive.test.mjs` (new) | Pure: the laws (`piston`, `prop`), top speed, resistance, machine state, how a machine part moves, the check on a `moving` list | 2 |
| `tools/route-curves.mjs` (new) | The curves and points a train meets from the start, on the main or the flat-out route, in the default or a grown world. Pure; the tests use it | 2 |
| `src/roster.js` | `RANGE` down to 1 t, 20 kW, 1 kN; the Gadfly entry (`drive`, `tipsAt`) | 2 |
| `src/train.js` | Asks `drive.js` for pull, top speed and resistance; steps the machine state; `tipsAt`; loads and moves `moving` parts; `couples` | 3, 4, 5 |
| `src/main.js` | `?step=`, `?od=`, the state's `gear` (1); the state's `machine` and `parts` (3); `makeTrain` honours `couples: false` (5); the card's voice line (9) | 1, 3, 5, 9 |
| `generators/pack.mjs`, `tests/pack.test.mjs` (new) | `checkExtras`: `moving`, `couples`, `tyres`; schema 1.2.0 | 4 |
| `generators/INSTRUCTIONS.md` | "Machine parts" (4); `couples`, service `light` (5); `tyres` (7) | 4, 5, 7 |
| `src/shunt.js`, `src/card.js`, `tools/page-eval.sh` (new) | The yard neither couples to nor books a train that does not couple; the card names the drive; a tool to run a script in the loaded game | 5 |
| `src/voices.js`, `tests/voices-drone.test.mjs` (new), `tools/check-voices.mjs` | Continuous voices: `DRONES`, `droneVariant`, `dronePlan`, `droneNow`, `tyreHum` | 6 |
| `src/sound.js`, `src/settings.js`, `src/ui.js`, `tests/settings.test.mjs`, `tests/sound-drone.test.mjs` (new), `tools/check-drone.mjs` (new) | Plays a continuous voice; the variant setting and `?try=`; the choice under "Sounds" | 7 |
| `generators/train-loco-prop.mjs`, `packs/train-loco-prop/` (new) | The pack (Astra) | 8 |
| `AGENTS.md` | Updated in tasks 1, 2, 3, 4, 5, 7, 9, each its own paragraphs | |

## Order

`1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9`, nothing in parallel. Sessions: **A** = tasks 1, 2. **B** = tasks 3, 4, 5. **C** = tasks 6, 7. **D** = task 8 (Astra; it needs `moving`, `couples` and `tyres` documented, so it follows task 7). **E** = task 9.

## Decisions pinned here (the spec left them to the builder)

**The trolley's figures** (all estimates): 30 kW, 2 kN, 140 km/h, 1.5 t, `drive: 'prop'`, `tipsAt: 0.6`.

**The prop law.** With `x = v / top`, `top = topSpeed(engine, overdrive)`, `E` and `P` the effort and power (times `OVERDRIVE` in overdrive), `W = weightT + trailT`:

```
thrust   = clamp((revs - 0.25) / 0.75, 0, 1)                    // nothing at idle
rise(x)  = 0.35 + 0.65 * min(1, x / 0.4)                        // stalled at a stand, best at 40% of top speed
ease(x)  = 1 - 0.5 * clamp((x - 0.72) / 0.08, 0, 1)             // the propeller unloads: half the thrust from 80% of top speed
forward  = thrust * min(E * rise(x), P / max(v, 1)) / W * ease(x) * clamp((1 - x) / 0.04, 0, 1)
backward = thrust * 0.15 * clamp((8 / 3.6 - v) / 0.5, 0, 1)     // creeps, never past 8 km/h
```

By simulation at 60 frames a second from idle (and the same at the warp's 20): 20 km/h in 10.3 s, 100 km/h in 34.0 s, settled flat out at 138.47 km/h. It tips at 137.11 km/h on an R144 corner and 144.53 km/h on an R160.

**Why `ease` is there.** From the default start (its middle at 60 m) the main line has R144 corners at 1,079 to 1,144 m and 1,672 to 1,737 m before the fast points `fastIn` at 1,774 m; without `ease` the trolley reaches tipping speed at 1,144 m and never gets to the fast line. With it: 123.9 km/h at the end of the first corner, 136.0 km/h when its tail clears the second, tipping speed at 1,871 m, by when it is on the outer line (R600 points, then R160 corners at 2,816 m and beyond). Held to the main line it meets the R144 at 2,816 m at 138.4 km/h and comes off there. In overdrive it reaches tipping speed at 571 m and comes off at 1,079 m. Task 2 holds all of this by test, on the real layout.

**Machine state.** `{ revs, draught }`, each 0..1, in `Train.machine`. Each follows its target by `x += (target - x) * (1 - exp(-dt / seconds))`. `draught` (every engine): target `max(0.15, throttle)`, 2 s. `revs` (prop only; 0 for any other engine): target `max(0.25, throttle)`, 1 s. A derailed train's targets are 0. The first call starts at the targets, so a still taken at load shows an idling engine.

**Machine parts.** `kind` is `spin` (`perMin` at state 1), `rock` (`perMin`, `swing` degrees, optional `phase` degrees) or `slide` (`travelM`: the node sits `travelM × state` along the axis; or `perMin` and `swing` metres: it goes to and fro as a scene prop's does). `by` is `revs`, `draught` or `throttle` in this plan.

**The trolley's voice** (`DRONES.prop` in `src/voices.js`): a petrol engine of 2,400 rpm firing twice a turn (80 Hz at full revs, 20 Hz at idle), a two-blade propeller at 900 rpm (blade rate 30 Hz at full revs), and wash (noise through a band at `500 + 700 × revs` Hz, Q 0.7). Variants, as shares of loudness (engine, propeller, wash) and the engine's harmonics: `putter` (0.80, 0.45, 0.40, soft), `drone` (0.45, 0.80, 0.40, soft), `rasp` (0.75, 0.35, 0.55, hard). `putter` is the default provisionally, until the user has listened. The whole at full revs has half the root-mean-square level of one plain exhaust beat of that engine at full work.

---

### Task 1: The proof that nothing changed: a baseline that can be taken again

**Kind:** harder (the tools are small, the determinism has to be proved). **Hot files:** `src/main.js`: one line changed in the animation loop, one line beside `?drive=`, one key in the `?shot=` state object, two comment lines in the list of URL options.

**Files:**
- Modify: `src/main.js`, `tools/voice-test.html`, `tools/voice-render.sh`, `AGENTS.md` ("Checking your work": `?step=`, `tools/baseline.sh`)
- Create: `tools/baseline.sh`, `tools/same-state.mjs`, `tools/same-picture.py`

**Why it is built this way.** `src/main.js` runs `?warp=` at fixed steps, then goes on by the wall clock for 20 frames (and for however many frames pass before the sky has loaded) before it saves the frame and the state. So two runs of unchanged code differ. `?step=0` gives the world no time after the warp: the state saved is exactly the state the warp left, no smoke is made, and the camera, which snaps to its place on its first frame, stays there.

**Interfaces (produced):**
- `?step=<seconds>`: every frame the simulation, the smoke and the cameras are given this many seconds in place of the time that passed. `step=0` holds the world still. In the loop: `const dt = params.has('step') ? Number(params.get('step')) : Math.min(timer.getDelta(), 0.1);`.
- `?od=1`: the first train starts in overdrive (it only tells under the player's hand, so with `?drive=`).
- The shot state's `gear`: for every wheel, rod, crosshead, link and truck node of the followed train's lead vehicle, `[name, position x, y, z, rotation x, y, z]`, each number rounded to six places.
- `SEED=<n> tools/voice-render.sh …`: the page replaces `Math.random` with a seeded generator before it imports anything. With no seed nothing changes.
- `tools/voice-render.sh <engine> mix [speed] [throttle]`: the whole of one train's sound as the game mixes it (no solo: exhaust, hiss, rumble, rail joints, wind), heard from a camera that starts 60 m to one side and ahead and passes the engine at 20 m/s, so level, left and right and the Doppler shift all change. Existing parts are untouched.
- `node tools/same-state.mjs <a.done> <b.done>`: compares `trains` (every field), `points`, `signals`, `s`, `speed`, `status` and `gear`; prints `SAME` or the first difference; exits 1 on a difference. Other keys are ignored, so later tasks may add some.
- `uv run tools/same-picture.py <a.png> <b.png> [--most <share>]` (inline dependencies as `tools/measure_voice.py` has: pillow, numpy): prints the share of pixels that differ by more than 2 in 255 and the largest difference; exits 1 if the share is above `--most` (default 0).
- `tools/baseline.sh record` and `tools/baseline.sh check`, below.

- [ ] **Step 1: Set up.** Create the worktree and branch, `npm install`, start `node serve.mjs 8124` in the background. `npm run test:all`: PASS. `node tools/check-voices.mjs`, `check-layout.mjs`, `check-signals.mjs`: exit 0.
- [ ] **Step 2:** The `src/main.js` changes above; document `?step=` and `?od=` in its "Dev:" comment.
- [ ] **Step 3:** `tools/voice-test.html`: `seed=<integer>` (a classic `<script>` before the module: `seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296`), and `part=mix` (the `Sound` is made with no `solo`; the stand-in's camera moves as above; the summary leaves out `from`, `scale` and `expectedBeatsPerS`). `tools/voice-render.sh` passes `&seed=${SEED:-}` and documents `SEED` and `mix`.
- [ ] **Step 4:** Write `tools/same-state.mjs` and `tools/same-picture.py`.
- [ ] **Step 5: Write `tools/baseline.sh`.** `record` makes `scratch/baseline/` (`mkdir -p`; it refuses to run if a baseline is already there) and fills it; `check` makes the same set afresh in `scratch/baseline-now/` (emptied first) and compares item by item, printing `PASS <name>` or `FAIL <name>` with the difference, and exits 1 on any FAIL. The set:

  | Name | What | Compared by |
  |---|---|---|
  | `run` | `yard=off&crane=off&trains=4&warp=900&cam=side&step=0` | state, picture |
  | `drive` | `s=1680&drive=1&trains=1&yard=off&crane=off&warp=60&step=0` | state, picture |
  | `wreck` | `s=1560&speed=54&drive=0.6&trains=1&crane=off&yard=off&warp=20&step=0` | state, picture |
  | `gear-pacific`, `gear-garratt`, `gear-soviet` | `loco=train-loco-<x>&s=1110&trains=1&yard=off&crane=off&warp=4&cam=side&step=0` (the engine stands on the R144 corner at 1,079 to 1,144 m, its trucks swung, its wheels and rods turned by four seconds' running) | state (so `gear`), picture |
  | six solo renders, `SEED=7` | `train-loco-saddle exhaust 1.61`, `train-loco-pacific exhaust 12 1`, `train-loco-garratt exhaust 6`, `train-loco-steampunk whistle`, `train-loco-pacific hiss`, `train-crane-steam exhaust 8 1` | sha256 of the `.wav` |
  | two mixed renders, `SEED=7` | `train-loco-pacific mix 12 0.7`, `train-loco-garratt mix 8 0.7` | sha256 of the `.wav` |

  Each shot's `.done` and `.png` and each render's `.wav` and `.json` are copied into the directory under the item's name. Pictures are compared with `--most` read from `scratch/baseline/most.txt`.
- [ ] **Step 6: Record, then prove it steady.** `PORT=8124 tools/baseline.sh record`, with `0` in `most.txt`. Then `PORT=8124 tools/baseline.sh check` twice. Every state and every sha256 must PASS both times. If pictures FAIL on unchanged code, put twice the largest share seen into `most.txt`, say so in the report, and check twice more. If a state or a render differs between runs of unchanged code, stop and report which and how: every later proof rests on this.
- [ ] **Step 7:** Look at `gear-pacific.png`: the engine is on the curve with its bogie and tender turned. Open one mixed render's `.json`: `peak` is above 0. Update `AGENTS.md`. Commit `Tools: a baseline of what the engines do (state, gear, pictures, seeded renders) and a check against it; ?step= holds the world still for a shot`.

**Acceptance:** step 6's two checks print PASS for all fourteen items; `git status` shows only the files named.

**Reviewer, look hardest at:** that without `?step=`, `?od=` and `seed=` nothing behaves differently (read the three diffs); that `same-state.mjs` fails on an edited copy with one `gear` number changed and one `trains[n].s` changed; that `baseline.sh check` cannot pass by comparing a file with itself.

---

### Task 2: `src/drive.js`: the laws, the machine state, how a part moves; the trolley's figures

**Kind:** harder. **Hot files:** none.

**Files:**
- Create: `src/drive.js`, `tests/drive.test.mjs`, `tools/route-curves.mjs`
- Modify: `src/roster.js` (`RANGE`, the new entry, the header comment), `AGENTS.md` (Layout rows for `src/drive.js` and the tool; "Checking your work": the tests now cover `src/drive.js`)

**Interfaces (produced; later tasks use exactly these):**

```js
export const OVERDRIVE = { power: 2.5, effort: 1.4, top: 1.7 };   // moved from train.js, same values
export const TOP_SPEED = 75;                                       // m/s, moved from train.js
export const DERAIL_PUSH = 58.5;                                   // m/s² sideways, moved from train.js with its comment
export const MACHINE = { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2 };   // the one place for these
export const PROP = { stall: 0.35, peakAt: 0.4, easeFrom: 0.72, easeTo: 0.8, eased: 0.5, fade: 0.04, creep: 0.15, creepKmh: 8 };
export const STATES = ['revs', 'draught'];                         // what `by` may name, besides 'throttle'
export const DRIVES = { prop: 'propeller' };                       // drive -> the word the card shows
export function topSpeed(engine, overdrive)            // m/s; engine null -> 36; never above TOP_SPEED
export function pistonPull(engine, v, trailT, overdrive)   // m/s² at full regulator; engine null -> 0.45
export function resistance(speed, brake)               // m/s²: 0.012 + brake * 1.1 + 0.00004 * speed * speed
export function tipSpeed(engine, radiusM)              // m/s: sqrt(DERAIL_PUSH * (engine?.tipsAt > 0 ? engine.tipsAt : 1) * radiusM)
export function handPull(engine, s)                    // m/s² under the player's hand, already times the regulator
    // s = { v, throttle, brake, dir, trailT, overdrive, machine }; v is |speed|
export function stepMachine(machine, engine, s, dt)    // -> machine; s = { throttle, derailed }; machine null -> a new one at its targets
export function partPose(spec, phase, value, dt)       // -> { phase, turn } (radians) or { phase, shift } (metres)
export function checkMoving(list, taken = [])          // -> string[]: what is wrong, [] if nothing; `taken`: node names already spoken for
```

`tools/route-curves.mjs` (imports `src/layout.js` and `src/grow.js` only):

```js
export function routeCurves(net, { express = false, held = [], maxM = 9000 } = {})
    // walks from the label `start`, taking the straight way at every set of points, except: `fast` points the
    // branch if express (unless named in `held`), `rejoin` points the straight if express and the branch if not.
    // -> { curves: [{ fromM, toM, radiusStuds, radiusM }], points: [{ id, atM, leg }] }, metres from `start`,
    // touching pieces of one radius joined into one curve
// run directly: node tools/route-curves.mjs [--express] [--world <seed>] [--long <pieces>]   prints both lists.
// --world grows the default layout as the game does with ?scene=none: grow({ layout: DEFAULT_LAYOUT }, { seed, pieces: 420, kits: [] })
```

`handPull` rules: an engine with no `drive`, or one not in the law table, gives `s.throttle * pistonPull(engine, s.v, s.trailT, s.overdrive)` and nothing else. An engine with a known drive gives 0 when `s.v === 0 && s.brake >= 1`, otherwise its law ("The prop law" above). The law table is one object keyed by drive, so plan 2 adds `turbine` and plan 3 `atomic` as entries.

`pistonPull` and `topSpeed` are today's `_pull` and `get top` from `src/train.js`, the same arithmetic in the same order (`Math.max(lo, Math.min(hi, x))` is what `THREE.MathUtils.clamp` does).

`partPose`: `spin` and `rock` advance `phase` by `2π × perMin / 60 × value × dt`, kept within `0..2π`; `spin` turns by `phase`, `rock` by `radians(swing) × sin(phase + radians(spec.phase || 0))`; `slide` with `travelM` shifts `travelM × value` and leaves `phase` alone; `slide` with `perMin` shifts `swing × sin(…)` as `rock` does.

`checkMoving` wants, for each item: `node` a non-empty string not in `taken` and not listed twice; `kind` one of `spin`, `rock`, `slide`; `axis` one of `x`, `y`, `z`; `by` one of `STATES` or `throttle`; a `spin` a finite `perMin` other than 0; a `rock` finite `perMin` and `swing`; a `slide` either a finite `travelM` or finite `perMin` and `swing`. A `list` that is not an array is one problem. Each message names the item's node.

`src/roster.js`:

```js
'train-loco-prop': {
  name: 'Gadfly', wheels: 'four tyres, eight guide wheels',
  kin: 'Prop-Draisine of 1931, a propeller trolley for a mining company in Congo; every figure estimated',
  // Source: Douglas Self, "Propellor-Driven Locomotives" (http://www.douglas-self.com/MUSEUM/LOCOLOCO/proprail/proprail.htm,
  // read 2026-12-25): one picture and a caption. Nothing is published of its power, thrust, speed or weight:
  // all four are estimates. The top speed is what the page gives the 1917 Aerowagon.
  // No kinId or facts: it is no steam engine, and its voice is synthesised (src/voices.js, DRONES).
  // drive: which law drives it (src/drive.js). tipsAt: the share of the usual sideways limit at which it comes off.
  powerKW: 30, effortKN: 2, topKmh: 140, weightT: 1.5,
  drive: 'prop', tipsAt: 0.6,
},
export const RANGE = { powerKW: [20, 6000, 2], effortKN: [1, 500, 1], topKmh: [20, 250, 5], weightT: [1, 400, 0.5] };
```

(The new steps keep every value the old steps could reach.)

- [ ] **Step 1: Write the failing tests** in `tests/drive.test.mjs`. `legacyPull` and `legacyTop` are copied character for character from `_pull` and `get top` in `src/train.js` as they stand on master, with `THREE.MathUtils.clamp` written out.

```js
const pacific = ROSTER['train-loco-pacific'], gadfly = { ...ROSTER['train-loco-prop'], id: 'train-loco-prop' };
const SPEEDS = [0, 0.3, 1, 2.5, 5, 10.2, 15, 22, 30, 36, 36.11, 37, 37.5, 40, 61, 75];

test('the piston law is today\'s _pull to the last digit, for every roster engine, load and speed', () => {
  for (const e of [...Object.values(ROSTER), null]) for (const trail of [0, 49, 160, 420]) for (const od of [false, true]) for (const v of SPEEDS)
    assert.equal(pistonPull(e, v, trail, od), legacyPull(e, v, trail, od));
});
test('three figures worked out by hand', () => {
  assert.equal(pistonPull(pacific, 0, 160, false), 0.4682080924855491);
  assert.equal(pistonPull(pacific, 22, 160, false), 0.2165002627430373);
  assert.equal(pistonPull(pacific, 37, 160, false), 0.049511494598199306);
});
test('top speed is today\'s', () => { /* topSpeed === legacyTop for every roster engine, null, overdrive on and off */ });
test('an engine with no drive, or an unknown one, is driven by the regulator times the piston law', () => {
  for (const e of [pacific, null, { ...pacific, drive: 'nope' }]) for (const v of SPEEDS)
    assert.equal(handPull(e, { v, throttle: 0.6, brake: 1, dir: 1, trailT: 160, overdrive: false, machine: null }), 0.6 * legacyPull(e, v, 160, false));
});
test('resistance is today\'s expression', () => assert.equal(resistance(-30, 0.5), 0.012 + 0.5 * 1.1 + 0.00004 * 30 * 30));
test('tipping speed', () => { near(tipSpeed(gadfly, 144 * 0.287) * 3.6, 137.11, 0.01); near(tipSpeed(gadfly, 160 * 0.287) * 3.6, 144.53, 0.01); near(tipSpeed(pacific, 144 * 0.287) * 3.6, 177.0, 0.1); });
```

  The prop law, through a helper in the test, `run(engine, { secs, dt = 1 / 60, throttle = 1, dir = 1, brake = 0, overdrive = false, speed = 0, from = 60 })`. It starts the machine explicitly at idle (`stepMachine(null, engine, { throttle: 0, derailed: false }, 0)`), then steps exactly as the manual branch of `Train._drive` does (`stepMachine` with the throttle, then `speed += dir * handPull * dt` unless speed is 0 and the pull is 0, then `speed -= sign(speed) * min(|speed|, resistance(speed, brake) * dt)`, then distance `+= speed * dt`), and returns the final speed and a trace of `{ t, s, v }` for every step.

```js
test('the trolley: 20 km/h in about 10 s, 100 km/h in about 35 s', () => { /* first passes 20 km/h between 9 and 11.5 s, 100 km/h between 31 and 37 s; the same within 0.2 s at dt 0.05 */ });
test('flat out it settles above the R144 tipping speed and below the R160 one', () => {
  const kmh = run(gadfly, { secs: 300 }).speed * 3.6;
  assert.ok(kmh > 137.11 + 1 && kmh < 140 && kmh < 144.53 - 3, `${kmh}`);
});
test('poor at a stand, best at 40% of top speed, half thrust from 80%, nothing at top speed', () => { /* full revs: handPull at v=0 is 2*0.35/1.5; at 0.4*top is 30/(0.4*top)/1.5; at 0.9*top is half of 30/(0.9*top)/1.5; at top and above 0 */ });
test('at idle the propeller gives no thrust: regulator shut, it only coasts', () => { /* machine.revs 0.25: handPull is 0 at every speed, both ways */ });
test('thrust answers the regulator about a second late', () => { /* from a stand, regulator opened: after 0.5 s the pull is under half what it is after 4 s */ });
test('with the reverser back it creeps, never past 8 km/h', () => { /* run dir -1 for 120 s: speed between -8/3.6 and -1 */ });
test('at a stand with the brake full on it does not move, whatever the revs', () => { /* handPull 0 with v 0, brake 1, revs 1; and run from speed 27.8 with throttle 0, brake 1 stops and then stays at exactly 0 for 30 s */ });
test('any figures the card allows give a finite pull, never negative, and none at top speed', () => { /* every corner of RANGE, overdrive on and off, SPEEDS: Number.isFinite, >= 0; 0 where v >= topSpeed */ });
```

  The approach, on the real layout (`const net = compile(DEFAULT_LAYOUT)`; `LEN = 4.5`, the trolley's length, since the whole train is checked; "over the limit on a curve" means some step of the trace has `s` between `fromM` and `toM + LEN` and `v >= tipSpeed(gadfly, radiusM)`):

```js
test('the line as planned: two R144 corners before the fast points', () => {
  const { curves, points } = routeCurves(net, { express: true });
  /* fastIn is at 1774 m (within 2), taken by the branch; curves before it: R144 at 1079-1144 and 1672-1737 (within 2); every curve beyond it is R160 or wider */
});
test('from the default start, flat out, it gets to the fast line and stays on round it', () => {
  const trace = run(gadfly, { secs: 400 }).trace;                       // 400 s is over four laps
  for (const c of routeCurves(net, { express: true, maxM: 16000 }).curves) /* never over the limit on c */;
  /* and its speed when its tail clears the second corner (s = 1737 + LEN) is at least 0.8 km/h under the tipping speed */
});
test('held to the main line it comes off at the corner at 2,816 m', () => { /* route { express: true, held: ['fastIn'] }: the first curve it is over the limit on starts at 2816 (within 2) */ });
test('in overdrive it comes off at the first corner, at 1,079 m', () => { /* run overdrive: the first curve over the limit starts at 1079 (within 2) */ });
test('the same at the warp\'s step of 0.05 s', () => { /* the three tests above with dt 0.05 */ });
```

  The machine and the parts:

```js
test('a new machine starts at its targets', () => assert.deepEqual(stepMachine(null, gadfly, { throttle: 0, derailed: false }, 0), { revs: 0.25, draught: 0.15 }));
test('revs follow the regulator a second behind', () => { /* 60 steps of 1/60 s at throttle 1 from idle: revs within 1e-6 of 0.25 + 0.75 * (1 - Math.exp(-1)) */ });
test('an engine with no prop has no revs, and its draught follows two seconds behind', () => { /* pacific: revs stays 0; draught after 2 s at throttle 1 within 1e-6 of 0.15 + 0.85 * (1 - Math.exp(-1)) */ });
test('derailed, everything runs down to nothing', () => { /* after 30 s derailed: revs and draught under 0.001 */ });
test('a frame of no time, and a long one, keep every state finite and within 0..1', () => { /* dt 0, 0.1, 5 */ });
test('how a part moves', () => {
  near(partPose({ kind: 'spin', perMin: 900 }, 0, 1, 1 / 60).turn, Math.PI / 2);
  near(partPose({ kind: 'spin', perMin: 900 }, 0, 0.25, 1 / 60).turn, Math.PI / 8);
  near(partPose({ kind: 'slide', travelM: 0.6 }, 0, 0.5, 1).shift, 0.3);
  near(partPose({ kind: 'rock', perMin: 60, swing: 10 }, 0, 1, 0.25).turn, 10 * Math.PI / 180);
  /* a spin's phase stays within 0..2π after 10,000 steps; with value 0 nothing moves */
});
test('what is wrong with a moving list is said in words; a good one has nothing wrong', () => {
  assert.deepEqual(checkMoving([{ node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 }, { node: 'rods', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 }]), []);
  /* one problem each, naming the node: by 'pile'; kind 'wobble'; axis 'w'; a spin with no perMin; a node listed twice; a node in `taken`; a list that is an object */
});
test('the roster: Gadfly is a prop, tips at 0.6, and its figures are inside RANGE', () => { /* also: every older engine's four figures are unchanged (a literal table) */ });
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, `src/drive.js` not found.
- [ ] **Step 3: Implement** `tools/route-curves.mjs`, then `src/drive.js` (a header comment in the manner of `src/voices.js`: what it is, that it is pure, who shares it), and make the `src/roster.js` changes.
- [ ] **Step 4: Run** `npm test`, `node tools/check-voices.mjs` and `node tools/route-curves.mjs --express`. Expected: all pass; the check prints three `generic` lines for Gadfly; the tool lists `fastIn` at 1,774 m with R144 curves at 1,079 and 1,672 m before it.
- [ ] **Step 5: Update `AGENTS.md`** (Layout rows: "`src/drive.js` | Driving laws (piston, propeller), the machine state every law, moving part and voice reads, and how a machine part moves. Pure: no three.js, no DOM"; the tool under `tools/`; the tests sentence names `src/drive.js`).
- [ ] **Step 6: Commit** `Driving laws in a module of their own: the piston law as it was, a propeller law that reaches the fast line, machine state and machine-part motion; Gadfly's figures`.

**Acceptance:** `npm test` passes, with the tests above present by name; `git diff master -- src/train.js` is empty (nothing uses the module yet).

**Reviewer, look hardest at:** `legacyPull` and `legacyTop` in the test against `src/train.js` on master, character by character. Then the approach tests: that "over the limit" counts the train's whole length, and the two thin margins (136.0 against 137.1 km/h leaving the second corner; 138.5 against 137.1 settled).

---

### Task 3: The train drives by `drive.js` and carries a machine state

**Kind:** mechanical. **Hot files:** `src/main.js`, one line (two keys in the `state` object of the `?shot=` block).

**Files:**
- Modify: `src/train.js`, `src/main.js`, `AGENTS.md` ("Engines": the laws live in `src/drive.js`, `drive` in a roster entry names one, `tipsAt`, and that the auto-driver always drives by the piston law)

**Interfaces:**
- Consumes: Task 2's exports.
- Produces: `train.machine` (`{ revs, draught }`, never null after the first `update`); the shot state's `machine` (the followed train's) and `parts` (a number for each of the lead vehicle's moving parts; `[]` until Task 4).

- [ ] **Step 1:** In `src/train.js`: import from `./drive.js`; delete the local `TOP_SPEED`, `OVERDRIVE` and `DERAIL_PUSH`; `get top()` returns `topSpeed(this.engine, this.overdrive && !this.auto)`; `_pull(v)` returns `pistonPull(this.engine, v, this.trailT, this.overdrive && !this.auto)` (the auto-driver keeps calling `_pull`: it is never held back by a law).
- [ ] **Step 2:** `this.machine = null` in the constructor. In `update(dt)`, before `this._drive(dt)`: `this.machine = stepMachine(this.machine, this.engine, { throttle: this.throttle, derailed: !!this.derailed }, dt)`.
- [ ] **Step 3:** In the manual branch of `_drive`, `pull` becomes `handPull(this.engine, { v: Math.abs(this.speed), throttle: this.throttle, brake: this.brake, dir: this.dir, trailT: this.trailT, overdrive: this.overdrive, machine: this.machine })` and the drag line uses `resistance(this.speed, this.brake) * dt`. Nothing else in that branch changes.
- [ ] **Step 4:** In `_tooFast`, the limit is `DERAIL_PUSH * tips`, with `tips = this.engine?.tipsAt > 0 ? this.engine.tipsAt : 1`.
- [ ] **Step 5:** In `src/main.js`, add to the `state` object: `machine: train.machine, parts: (train.lead.userData.moving || []).map(p => +(p.at || 0).toFixed(3))`.
- [ ] **Step 6: Prove nothing changed.** `npm test`; `PORT=8124 tools/baseline.sh check`: PASS for all fourteen items. `scratch/baseline-now/drive.done` shows `machine` with `revs: 0` and `draught` near 1.
- [ ] **Step 7:** Update `AGENTS.md`; commit `Trains drive by src/drive.js and carry a machine state; a roster entry may set tipsAt`.

**Acceptance:** step 6 as written.

**Reviewer, look hardest at:** the manual branch of `_drive` line by line against master (the order of the two speed updates, the `was * this.speed < 0` stop, the clamp), and that the auto branch is untouched.

---

### Task 4: Machine parts in a train pack: contract, check and engine

**Kind:** harder. **Hot files:** none.

**Files:**
- Modify: `src/train.js` (`loadPackVehicle`, `update`, `_swing`), `generators/pack.mjs`, `generators/INSTRUCTIONS.md`, `AGENTS.md` ("Asset packs": a train pack may list machine parts)
- Create: `tests/pack.test.mjs`

**Interfaces:**
- Consumes: `checkMoving`, `partPose`, `STATES` (Task 2); `train.machine` (Task 3).
- Produces: `v.userData.moving`: `[{ ...spec, node, rest, phase, at }]`; from `generators/pack.mjs`, `export function checkExtras(scene, meta)` (throws by `assert` on the first thing wrong).

- [ ] **Step 1: Baseline for the generators.** Run every `generators/train-*.mjs`, `stop-*.mjs`, `scene-ashby-vale.mjs` and `kit-drylands.mjs`; `git status --porcelain packs/` must be empty. If it is not before any change, stop and report which pack: do not go on.
- [ ] **Step 2: Write the failing tests** in `tests/pack.test.mjs` (a three.js `Group` built in the test stands for the model):

```js
const model = () => { const s = new THREE.Group(); for (const n of ['fixed', 'propeller', 'wheelset_1']) { const o = new THREE.Group(); o.name = n; s.add(o); } return s; };
const meta = extra => ({ wheelsets: [{ node: 'wheelset_1', zM: 0, radiusM: 0.3 }], ...extra });
const spin = { node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 };
test('a pack with none of the new fields passes', () => checkExtras(model(), meta({})));
test('a good moving part passes', () => checkExtras(model(), meta({ moving: [spin] })));
test('a moving node must be in the model', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'fan' }] })), /fan/));
test('a moving node must be a direct child of the root, unturned and unscaled', () => { /* nested under 'fixed'; rotation.y = 0.1; scale 2: each throws naming the node */ });
test('a wheelset cannot also be a machine part', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'wheelset_1' }] })), /wheelset_1/));
test('whatever checkMoving refuses, the pack check refuses', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, by: 'pile' }] })), /pile/));
test('couples and tyres are true or false', () => { /* couples: 'no' throws; tyres: 1 throws; couples: false, tyres: true pass */ });
```

- [ ] **Step 3: Run** `npm test`: FAIL, `checkExtras` is not exported.
- [ ] **Step 4: Implement `checkExtras`** in `generators/pack.mjs` and call it from `save` for a train, beside `checkTrucks`. `taken` for `checkMoving` is every wheelset, rod, crosshead, link and crane node the manifest names. In `save`, the schema version is `'1.2.0'` when the details have `moving`, `couples` or `tyres`, and otherwise exactly what it is today.
- [ ] **Step 5: The engine.** In `loadPackVehicle`: `v.userData.moving` from `t.moving`, leaving out (with one `console.warn` naming pack and node) any item `checkMoving` refuses or whose node is not in the model; each kept item gets `node`, `rest: node.position.clone()`, `phase: 0`, `at: 0`. In `update`, after the rods are moved and before the trucks swing, for each part: `value` is `this.throttle` for `by: 'throttle'`, else `this.machine?.[p.by] ?? 0`; take `partPose(p, p.phase, value, dt)`; store `phase` and `at` (the turn or the shift); put the node at `rest` and, for a slide, shift it along its axis; for a turn set `node.rotation[axis]`, and for the `y` axis also `node.userData.turnY`. In `_swing`: `node.rotation.y = yaw + (node.userData.turnY || 0)`, so a fan in a tender's roof (plan 2) spins and swings.
- [ ] **Step 6: `generators/INSTRUCTIONS.md`.** Replace the bullet that ends "There is no separate spinning-node type" with one that sends the reader to a new section, "### Machine parts (propellers, fans, pulleys, levers)", after "Wheels and rods". It says: the `moving` list in the `train` block with the example from the spec (propeller only, and one `throttle` slide); the three kinds and their fields, as in "Decisions pinned here"; what each `by` means (`revs`: how fast the prime mover turns, 0.25 at idle, for a propeller engine only so far; `draught`: fans and blowers, follows the regulator two seconds behind, 0.15 at a stand; `throttle`: the regulator itself); a moving node is a direct child of the scene root with no rotation and unit scale, its origin on its axis, may be listed in a truck, and may not be a wheelset, rod, crosshead, link or crane node; the model's bounding box is taken as built, so build a propeller with a blade upright and keep the whole swept circle inside the loading gauge; a still part must not cross the swept circle; these fields need `"schemaVersion": "1.2.0"`.
- [ ] **Step 7: See it move**, with a throwaway pack under `scratch/` (git-ignored; nothing to clean up):

```bash
mkdir -p scratch/packs/moving-test && cp packs/train-crane-steam/model.glb scratch/packs/moving-test/
node -e 'const fs=require("fs"),m=JSON.parse(fs.readFileSync("packs/train-crane-steam/manifest.json"));m.id="moving-test";delete m.train.crane;m.train.moving=[{node:"slew",kind:"spin",axis:"y",by:"draught",perMin:40}];fs.writeFileSync("scratch/packs/moving-test/manifest.json",JSON.stringify(m))'
PORT=8124 tools/shot.sh t4-a 'loco=../scratch/packs/moving-test&trains=1&crane=off&yard=off&cam=side&frames=20'
PORT=8124 tools/shot.sh t4-b 'loco=../scratch/packs/moving-test&trains=1&crane=off&yard=off&cam=side&frames=90'
```

  (No `step=` here: the part must be given time to turn.) Expected: both frames saved, no console error, `parts` holds one number in each state and they differ, and in the two pictures the crane's house and jib stand at visibly different angles. Then a moving part that is wrong: change `by` to `"pile"` in the scratch manifest and shoot again: the engine loads, the log has one warning, `parts` is `[]`.
- [ ] **Step 8: Prove nothing else changed.** `npm test`; step 1's generators again with `git status --porcelain packs/` empty; `PORT=8124 tools/baseline.sh check`: PASS for all fourteen (the three `gear` items are the ones this task could break: wheels, rods and trucks of engines with no `moving`).
- [ ] **Step 9:** Update `AGENTS.md`; commit `Machine parts in train packs: nodes that spin, rock or slide with the machine, not the wheels`.

**Acceptance:** steps 7 and 8 as written; the reviewer opens `t4-a.png` and `t4-b.png`. They are stills: say that motion was not watched.

**Reviewer, look hardest at:** the order inside `update` (wheels, trucks to rest, rods, machine parts, swing) and that a truck's own nodes are left alone when a pack has no `moving`; then that `INSTRUCTIONS.md` and the loader agree word for word on kinds, fields and `by`.

---

### Task 5: A vehicle that does not couple; the card names the drive

**Kind:** harder (the yard test). **Hot files:** `src/main.js`, inside `makeTrain` only (about three lines).

**Files:**
- Modify: `src/train.js` (one getter), `src/main.js`, `src/shunt.js`, `src/card.js`, `generators/INSTRUCTIONS.md`, `AGENTS.md` ("Asset packs": `couples`; "Engines": the card shows the drive and the ranges reach down to a trolley's; "Checking your work": `tools/page-eval.sh`)
- Create: `tools/page-eval.sh`

**Interfaces:**
- Produces: `get couples()` on `Train`: false only when the lead vehicle's manifest has `train.couples === false`. `tools/page-eval.sh '<query>' <script.js>`: starts headless Chrome on the game as `tools/shot.sh` does (its own `--user-data-dir` under `scratch/`), waits for `window.game`, runs the script file as the body of an async function in the page (`Runtime.evaluate` with `awaitPromise` and `returnByValue`, over the DevTools socket as `tools/page-shot.mjs` does), prints what it returns as JSON, and exits 1 on an exception or after two minutes.

- [ ] **Step 1:** `Train.couples` as above (a train with no vehicles couples).
- [ ] **Step 2:** `makeTrain` in `src/main.js`: once the lead vehicle is loaded, if its manifest says `couples: false` the rake is not loaded, whatever `?consist=`, `?coach=` or `?service=` say, and `service` becomes the manifest's `train.service`, or `'light'` without one. Settle both before `new Train(...)`, so `duty` and the goods-trip block see the settled service.
- [ ] **Step 3:** `src/shunt.js`: in `meet`, a cut couples only to a train that `couples` (it still buffers up, and still crashes above `BUMP`); `book` answers false for a train that does not couple.
- [ ] **Step 4:** `src/card.js`: when the engine's `drive` is a key of `DRIVES` (from `./drive.js`), the `.kin` line ends ` · Drive: <word>`. For any other engine the line is exactly as now. The sliders take their bounds from `RANGE` already.
- [ ] **Step 5:** `generators/INSTRUCTIONS.md`, under `kind: "train"`: `"couples": false` (the vehicle always runs alone; nothing is put behind it and a yard will not couple wagons to it; give it `"service": "light"`); add `light` to the services in the manifest example with "calls nowhere".
- [ ] **Step 6: See it run alone**, with a scratch copy of the saddle tank:

```bash
mkdir -p scratch/packs/alone && cp packs/train-loco-saddle/model.glb scratch/packs/alone/
node -e 'const fs=require("fs"),m=JSON.parse(fs.readFileSync("packs/train-loco-saddle/manifest.json"));m.train.couples=false;m.train.service="light";fs.writeFileSync("scratch/packs/alone/manifest.json",JSON.stringify(m))'
PORT=8124 tools/shot.sh t5-alone 'loco=../scratch/packs/alone&consist=train-wagon-van,train-wagon-van&service=freight&trains=1&warp=120&step=0'
PORT=8124 tools/shot.sh t5-card 'loco=train-loco-pacific&card=1'
```

  Expected: `t5-alone` state has `spinning` of length 1 (one vehicle), `service: "light"`, status `non-stop`, and the still shows the engine alone. `t5-card.page.png` shows the Pacific's card with no "Drive:" on it.
- [ ] **Step 7: The yard, headless.** Write `scratch/yard-couples.js` and run it twice with `tools/page-eval.sh`, once with `loco=../scratch/packs/alone&trains=1&crane=off` and once, as the control, with `loco=train-loco-saddle&n=0&trains=1&crane=off`:

```js
const t = game.train, y = game.shunt, wait = s => new Promise(r => setTimeout(r, s * 1000));
const behind = (cut, speed) => {            // stand the engine 6 m behind a cut on the cut's own road, rolling towards it
  t.path = cut.path.map(e => ({ ...e })); t.s = cut.s - cut.length - 6;
  Object.assign(t, { auto: false, dir: 1, throttle: 0, brake: 0, speed, derailed: null }); t.update(0);
};
const out = { couples: t.couples, booked: y.book(t) };
const [a, b] = y.cuts.filter(c => c.road !== null);
behind(a, 2); await wait(8);
out.slow = { speed: t.speed, inTow: y.towed(t).length, derailed: !!t.derailed };
if (y.towed(t).length) y.setDown(t);
behind(b, 8); await wait(4);
out.hard = { derailed: !!t.derailed, cutDerailed: !!b.derailed };
return out;
```

  Expected for the engine that does not couple: `couples` false, `booked` false, `slow` is `{ speed: 0, inTow: 0, derailed: false }`, `hard` is derailed on both counts. Expected for the control: `couples` true, `slow.inTow` 1 (which shows the script does meet the cut), `hard` derailed. If the script cannot stand the engine behind a cut (the control's `slow.inTow` is 0), report what `out` held and how the yard's roads lie; do not change `src/shunt.js` to suit the script.
- [ ] **Step 8:** `npm test`; `PORT=8124 tools/baseline.sh check`: all PASS. Update `AGENTS.md`; commit `A pack may say it does not couple: it runs alone and the yard leaves it alone; the engine card names the drive`.

**Acceptance:** steps 6, 7 and 8 as written.

**Reviewer, look hardest at:** `src/shunt.js`: that a train which does not couple still stops at a cut below 4 m/s and still derails above it, and that nothing changed for a train that does couple (step 7's control). Then that the `makeTrain` edit is confined to that function.

---

### Task 6: Continuous voices, planned in `src/voices.js`

**Kind:** harder. **Hot files:** none.

**Files:**
- Modify: `src/voices.js`, `tools/check-voices.mjs`, `voices/README.md` (a short section: voices of engines that are not piston steam engines are synthesised from `DRONES` in `src/voices.js`, are not in the catalogue and are measured from nothing)
- Create: `tests/voices-drone.test.mjs`

**Interfaces (produced):**

```js
export const DRONES = { prop: { label: 'petrol engine and propeller', beats: false, default: 'putter', variants: { putter: {…}, drone: {…}, rasp: {…} }, … } };
export function droneVariant(drive, name)                  // the variant that will play: `name` if the drive has it, else the drive's default; null for a drive DRONES does not have
export function plainRms(big, kind, sampleRate = 44100)   // root-mean-square level of one plain exhaust beat at full work
export function dronePlan(engine, variant, { big = 0, kind = 0, sampleRate = 44100 } = {})
    // null for an engine with no drive, or one DRONES does not have. Otherwise (variant resolved by droneVariant)
    // { drive, variant, label, beats, level, sampleRate, layers: [{ name, kind: 'tone', harmonics: number[12], share } | { name, kind: 'noise', type: 'bandpass', q, share }] }
export function droneNow(plan, machine)                    // -> [{ hz, gain, rms }], one for each layer, in order; machine null -> every gain 0
export function droneLines(plan, machine)                  // -> [{ hz, amp }]: every harmonic of every tone layer, for checking a render
export function tyreHum(speed, sliding = 0)                // -> { gain, hz }: in place of wheelRumble for a pack on tyres
// voiceFor(engine, entries, drone = {})  drone = { variant, big, kind, sampleRate }; adds `drone` to the voice ONLY when dronePlan gives one
// voiceLine(voice): for a voice with `drone`: `Voice: ${label}, synthesised ("${variant}"); measured from no machine`
```

Rules:
- Shares are the variant's three figures divided by the root of the sum of their squares. `level = 0.5 * plainRms(big, kind, sampleRate)`.
- `plainRms`: the plain bursts are `exhaustBursts(voiceFor(null, []), { rate: 5, working: 1, beat: 1, big, kind })`; each has level `gain × through(freq, q)` with `through(hz, q) = sqrt(1/3) × sqrt(min(1, π × hz / (q × sampleRate)))` (the same reckoning `whistlePlan` uses for its breath); the result is the root of the sum of squares. For `big` 0, `kind` 0 at 44,100 Hz it is 0.316261729905652.
- `droneNow` for `prop`, with `r = clamp(machine.revs, 0, 1)` and `thrust = clamp((r - 0.25) / 0.75, 0, 1)`: engine `hz = max(1, 80 r)`, `rms = level × share × min(1, r / 0.25) × (0.35 + 0.65 r)`; propeller `hz = max(1, 30 r)`, `rms = level × share × r²`; wash `hz = 500 + 700 r`, `rms = level × share × thrust^1.5`. `gain` is `rms / sqrt(Σ harmonics² / 2)` for a tone and `rms / through(hz, q)` for noise.
- Harmonics. Engine, soft: `[1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.3, 0.22, 0.16, 0.12, 0.08]`; hard: `[1, 1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.65, 0.6, 0.5, 0.45, 0.4]`. Propeller: `[1, 0.8, 0.65, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.12, 0.1, 0.08]`.
- `tyreHum(speed, sliding)` is `{ gain: Math.min(0.3, speed / 90) + sliding / 12, hz: 160 + speed * 7 + sliding * 30 }`.
- The per-drive reckoning in `droneNow` is one function in the drive's `DRONES` entry, so plan 2 adds `turbine` and plan 3 `atomic` (with `beats` set) as entries.
- A comment above `DRONES` says, as `GALLOP`'s does, that every figure is invented, that nobody has heard it, that `putter` is the default only until the user has chosen, and points at `memory/sound-by-ear.md`.

- [ ] **Step 1: Write the failing tests** in `tests/voices-drone.test.mjs`:

```js
const gadfly = { ...ROSTER['train-loco-prop'], id: 'train-loco-prop' }, full = { revs: 1, draught: 1 }, idle = { revs: 0.25, draught: 0.15 };
test('an engine with no drive has no continuous voice, and its voice is what it was', () => {
  for (const [id, e] of Object.entries(ROSTER)) if (!e.drive) { assert.equal(dronePlan({ ...e, id }), null); assert.ok(!('drone' in voiceFor({ ...e, id }, [twoCyl]))); }
  assert.equal(dronePlan(null), null); assert.equal(dronePlan({ drive: 'nope' }), null);
});
test('the variant that will play', () => {
  assert.equal(droneVariant('prop', 'rasp'), 'rasp');
  for (const bad of ['gone', '', undefined, null, 7, 'constructor']) assert.equal(droneVariant('prop', bad), 'putter');
  assert.equal(droneVariant('nope', 'rasp'), null); assert.equal(droneVariant(undefined, 'rasp'), null);
  assert.equal(dronePlan(gadfly).variant, 'putter'); assert.equal(dronePlan(gadfly, 'rasp').variant, 'rasp'); assert.equal(dronePlan(gadfly, 'gone').variant, 'putter');
});
test('the plain exhaust beat it is set against', () => near(plainRms(0, 0), 0.316261729905652));
test('at full revs every variant is half as loud as a plain exhaust beat', () => {
  for (const v of Object.keys(DRONES.prop.variants)) { const p = dronePlan(gadfly, v); near(Math.hypot(...droneNow(p, full).map(l => l.rms)), 0.5 * plainRms(0, 0)); }
});
test('the tones are where the machine puts them', () => {
  const p = dronePlan(gadfly), [eng, prop, wash] = droneNow(p, full), [eng0, prop0, wash0] = droneNow(p, idle);
  near(eng.hz, 80); near(prop.hz, 30); near(wash.hz, 1200); near(eng0.hz, 20); near(prop0.hz, 7.5);
  assert.equal(wash0.gain, 0); assert.ok(eng0.gain > 0);            // at idle the engine putters and there is no wash
});
test('the gains give the levels', () => { /* tone: gain * sqrt(sum h² / 2) === rms; noise: gain * through === rms, both within 1e-12 */ });
test('nothing sounds with the machine stopped or missing, and nothing is ever not a number', () => { /* machine null, revs 0, revs 2, revs NaN: every gain finite and >= 0; null and 0 give all gains 0 */ });
test('the lines of a render', () => { /* droneLines(p, full) has 24 lines; includes { hz: 160 } and { hz: 150 }; amp of harmonic n is gain * harmonics[n-1] */ });
test('variants differ in what is loudest', () => { /* putter: engine rms > propeller rms; drone: the reverse */ });
test('the card says it is synthesised', () => assert.match(voiceLine(voiceFor(gadfly, [])), /^Voice: petrol engine and propeller, synthesised \("putter"\)/));
test('tyres hum softer than wheels rumble', () => { for (const v of [1, 10, 22, 39]) assert.ok(tyreHum(v).gain < wheelRumble(v).gain); assert.deepEqual(tyreHum(18), { gain: 0.2, hz: 286 }); });
```

- [ ] **Step 2: Run** `npm test`: the new file FAILS; `tests/voices.test.mjs` still passes untouched.
- [ ] **Step 3: Implement.** `tools/check-voices.mjs` prints one more line for each roster engine with a drive: its name, `drone`, `synth`, `<drive>/<default variant>`, the label.
- [ ] **Step 4: Run** `npm test` and `node tools/check-voices.mjs`: pass; the check prints the Gadfly's drone line and `0 problems`.
- [ ] **Step 5: Commit** `Continuous voices, planned: an engine with a drive has tones and noise that follow its machine; the propeller trolley's voice in three variants`.

**Acceptance:** `npm test` passes; `git diff master -- tests/voices.test.mjs` is empty.

**Reviewer, look hardest at:** that `voiceFor` returns an object with no new key for an engine without a drive (the existing tests compare whole plans), that `droneVariant` cannot be fooled by a name every object has (`constructor`), and the arithmetic of `gain` against `rms` for the noise layer.

---

### Task 7: The sound plays continuous voices; variants to choose by ear; tyres

**Kind:** harder. **Hot files:** none of the four, but `src/sound.js`, `src/settings.js` and `src/ui.js` have changed on master lately: read them as they are in the worktree before editing, and keep each edit a separate small hunk. `index.html` is not edited: the choice is built by `src/ui.js`.

**Files:**
- Modify: `src/sound.js`, `src/settings.js`, `src/ui.js`, `tools/voice-test.html`, `tools/voice-render.sh`, `generators/INSTRUCTIONS.md` (`tyres`), `AGENTS.md` (the `src/sound.js` and `src/voices.js` rows; "Engines": continuous voices and their variants; "Checking your work": rendering and checking a drone; Known gaps, sound: nobody has heard the trolley, no variant has been chosen, its horn is the plain steam whistle)
- Create: `tools/check-drone.mjs`, `tests/settings.test.mjs`, `tests/sound-drone.test.mjs`

**Interfaces:**
- Consumes: Task 6's exports; `train.machine` (Task 3; a train without one is silent in its drone).
- Produces: `settings.voiceProp` (default `'putter'`); `?try=<drive>:<variant>[,<drive>:<variant>]`; from `src/settings.js`, `export function voiceChoice(drive)`: what `?try=` says for that drive for this visit, else the setting `voice<Drive>`, as written (it may name nothing; `droneVariant` resolves it). The solo part `drone`. `TRY=<drive>:<variant> NAME=<suffix> tools/voice-render.sh <engine> drone <speed> <throttle>`. `node tools/check-drone.mjs <render.json>`.

**The rule for a variant.** The variant that plays is always `droneVariant(drive, voiceChoice(drive))`. The sound compares *that* with the variant of the plan it is playing, and builds again only when they differ: a name that does not exist resolves to the default, which is what is already playing, so nothing is rebuilt. Changing the choice in the settings panel clears the `?try=` override for that drive (otherwise the selector would do nothing during such a visit) and is kept as the setting; `?try=` itself is never saved.

- [ ] **Step 1: Write the failing tests.**

  `tests/settings.test.mjs` (set `globalThis.location` and a stand-in `globalThis.localStorage` first, then `await import('../src/settings.js?case=<n>')` so each case gets a fresh module):

```js
test('with nothing said, the choice is the default', …)                       // voiceChoice('prop') === 'putter'
test('?try= wins for the visit and is not saved', …)                           // '?try=prop:rasp': 'rasp'; nothing written to storage
test('a stored choice is used', …)                                             // storage { voiceProp: 'drone' }: 'drone'
test('a name that does not exist comes back as written, from the URL or from storage, and resolves to the default', …)
                                                                               // voiceChoice 'nope' / 'gone'; droneVariant('prop', it) === 'putter'
test('choosing in the panel clears the ?try= for that drive and is saved', …)  // '?try=prop:rasp', then setSetting('voiceProp', 'drone'): voiceChoice 'drone'; storage holds it
test('?try= that is malformed is ignored', …)                                  // '?try=', '?try=prop', '?try=:rasp', '?try=nope:rasp'
```

  `tests/sound-drone.test.mjs`: a `Sound` given a stand-in audio context (every `create…` returns an object with `connect(x)` returning `x`, `start`, `stop`, `disconnect`, and each audio parameter an object with `value` and no-op `setTargetAtTime`, `setValueAtTime`, `linearRampToValueAtTime`, `exponentialRampToValueAtTime`; it counts oscillators made and stopped) and `solo: 'drone'` (no ambient, no brakes), a stand-in trolley train as `tools/voice-test.html` builds one, and a `THREE.PerspectiveCamera`:

```js
test('a trolley\'s drone is built once: two oscillators after 200 frames', …)
test('a choice that names nothing builds it once, not every frame', …)        // setSetting('voiceProp', 'gone') first: still two made, none stopped, after 200 frames
test('a live switch stops the old oscillators and starts new ones, once', …)   // after setSetting('voiceProp', 'rasp') and 200 more frames: four made, two stopped, and v.tones holds exactly the two new ones
test('switching back and forth leaks nothing', …)                              // ten switches: made - stopped === 2
test('an engine with no drive makes no oscillator at all', …)                  // a Pacific stand-in, 200 frames: none made
test('when the catalogue arrives the drone is not doubled', …)                 // setCatalogue([...]) after 50 frames: made - stopped === 2
```

- [ ] **Step 2: Run** `npm test`: the two new files FAIL.
- [ ] **Step 3: `src/settings.js`.** `voiceProp: 'putter'` in `DEFAULTS`. `?try=` is read once from `globalThis.location?.search` into a table of its own, keyed by setting name, that is never saved; `voiceChoice(drive)` reads it first; `setSetting(name, …)` deletes that name from it.
- [ ] **Step 4: `src/sound.js`.**
  - `_fit` passes `{ variant: voiceChoice(train.engine?.drive), big: v.big, kind: v.kind, sampleRate: this.ctx.sampleRate }` to `voiceFor`, then builds the drone's nodes if the voice has one: for a tone layer an oscillator with `ctx.createPeriodicWave(real, imag, { disableNormalization: true })` (the harmonics in `imag`, from index 1) into a gain at 0 into the train's bus, the oscillator added to `v.tones` so the Doppler shift reaches it; for a noise layer `this._stream(bus, 1000, q, type)`. Building again first stops and disconnects what was there and takes its oscillators out of `v.tones`.
  - In `update`, for a voice with a drone: if `droneVariant(drive, voiceChoice(drive))` is not the plan's `variant`, `_fit` again; then `droneNow(plan, wreck ? null : train.machine)` and, for each layer, frequency and gain by `setTargetAtTime` (0.05 s and 0.08 s). With `solo` set, the gains are 0 unless `solo === 'drone'`. The drone's noise streams join `hiss` and `rumble` in the line that sets `playbackRate` for the Doppler shift.
  - Exhaust beats are not played when the voice has a drone whose `beats` is false.
  - A lead vehicle whose manifest has `train.tyres` true: `tyreHum` in place of `wheelRumble`, and no rail-joint knocks.
  - Nothing else changes: for a train with no drone and no tyres, every line that runs is a line that ran before.
- [ ] **Step 5: `src/ui.js`.** Under the existing "Sounds" heading in `#settings`, after its hint paragraph, built in code: for each drive in `DRONES` a `<label>` with its label and a `<select data-set="voice<Drive>">` of its variants, then a hint: "Nobody has heard these voices yet: pick the one you like." The select shows `droneVariant(drive, voiceChoice(drive))`. The existing `show` and `input` code learns a `<select>` (its value is a string, not a number). Build it before `inputs` is collected.
- [ ] **Step 6: `generators/INSTRUCTIONS.md`**, under `kind: "train"`: `"tyres": true` (it runs on tyres: the engine gives it a soft hum in place of the rumble and no knock at the rail joints; its wheelsets are still listed and still checked against the rails).
- [ ] **Step 7: The render.** `tools/voice-test.html`: for an engine with a `drive`, `part=drone` is allowed; the stand-in train takes `exhausts` and `tyres` from the pack's manifest if there is one (none: no exhausts) and carries `machine: { revs, draught }`, both 0 for the first half second and then `max(0.25, throttle)` and `max(0.15, throttle)`; the summary gains `variant`, `revs` and `lines` (`droneLines` at those revs), and for `drone` leaves out `from`, `scale` and `expectedBeatsPerS` (a drone is matched to no catalogue entry). For an engine without a drive the page does exactly what it did. `tools/voice-render.sh` passes `&try=${TRY:-}`; the output name gains `-<variant>` when `TRY` is set and `-<suffix>` when `NAME` is set, so one render does not overwrite another; its header documents `drone`, `TRY` and `NAME`.
- [ ] **Step 8: `tools/check-drone.mjs`.** Reads `<render>.json` and the `.wav` beside it (16-bit mono). The page scales every render so that its peak is 0.9, which moves every line alike: so the checker compares levels only relative to the strongest planned line, and reads loudness from the `peak` the page recorded before scaling, which it prints. Over the last two seconds, with a Hann window, it measures the amplitude at each of `lines` that has no other line within 3 Hz and is planned within 20 dB of the strongest (Goertzel; weaker lines sink into the wash), prints planned and measured in decibels below the strongest planned line, and exits 1 if any line is more than 3 dB from its plan.
- [ ] **Step 9: Prove the old sound is the old sound.** `npm run test:all` passes. `PORT=8124 tools/baseline.sh check`: PASS for all fourteen; the eight renders are the ones this task could break, and the two mixed ones carry rumble, rail joints, level by distance and the Doppler shift.
- [ ] **Step 10: Render and check the new one.** Until the pack exists the page finds no manifest, which step 7 allows.

```bash
for v in putter drone rasp; do
  SEED=7 TRY=prop:$v PORT=8124 tools/voice-render.sh train-loco-prop drone 0 1
  node tools/check-drone.mjs scratch/voices/train-loco-prop-drone-$v.json
  uv run tools/measure_voice.py scratch/voices/train-loco-prop-drone-$v.wav --spectrogram scratch/voices/train-loco-prop-drone-$v.png
done
SEED=7 TRY=prop:putter NAME=idle PORT=8124 tools/voice-render.sh train-loco-prop drone 0 0
SEED=7 TRY=prop:nope NAME=nope PORT=8124 tools/voice-render.sh train-loco-prop drone 0 1
PORT=8124 tools/shot.sh t7-settings 'menu=settings'
PORT=8124 tools/shot.sh t7-try 'menu=settings&try=prop:rasp'
```

  Expected: three checks exit 0; each picture shows level lines 80 Hz apart from 160 Hz up, starting half a second in, and a band of noise about 1,200 Hz; five `.wav` files stand side by side (three variants at full revs, `-putter-idle`, `-nope-nope`); the idle render's `peak` is lower than the full one's; the `nope` render's sha256 is the full `putter` render's (a wrong name plays the default); `t7-settings.page.png` shows the choice under "Sounds" with "putter" selected and the rest of the panel as before; `t7-try.page.png` shows "rasp" selected. Report each variant's `peak` beside the `peak` of `train-crane-steam exhaust 8 1` from the baseline: reported, not judged.
- [ ] **Step 11:** Update `AGENTS.md`; commit `Continuous voices, played: tones and noise that follow an engine's machine, with the Doppler shift; variants under Sounds in the settings panel and by ?try=; tyres hum and do not knock`.

**Acceptance:** steps 9 and 10 as written. Say in the commit body and the report that the voices were measured, not heard.

**Reviewer, look hardest at:** the life of the oscillators (the tests count them; read `_fit` for a path that builds without stopping), and the diff of `update` for a train with no drone: the baseline proves three engines, the reading proves the rest.

---

### Task 8: The pack `train-loco-prop`, generated by Astra

**Kind:** delegated (a Paseo agent on `codex/gpt-6.3-astra`), in the worktree, after Task 7. **Hot files:** none.

**Files:**
- Create: `generators/train-loco-prop.mjs`, `packs/train-loco-prop/manifest.json`, `packs/train-loco-prop/model.glb`

**The brief** (send as written):

> Read `generators/INSTRUCTIONS.md` and follow it exactly, including the section "Machine parts" and the fields `couples` and `tyres`.
>
> Build one pack: id `train-loco-prop`, kind `train`, role `locomotive`, `"service": "light"`, `"couples": false`, `"tyres": true` (it runs on pneumatic tyres; the engine hums for it instead of rumbling), display name "Propeller trolley".
>
> The crude input: *A propeller-driven rail trolley of about 1931, built for a mining company in the tropics. An open riveted steel frame about 4.5 m long on standard gauge. Four pneumatic tyres run on the rail heads, on two axles, one near each end; between them four pairs of small flanged guide wheels, on four more axles, keep it on the rails. A petrol engine amidships with an exposed radiator and a bare exhaust stub; a belt from the engine's small pulley and flywheel up to a big pulley; in front of that, on the same shaft, a two-blade wooden propeller about 1.8 m across at the very front of the vehicle, with a headlight at its hub and a token hoop of a guard round it. A bench seat, a fuel can, and a canvas awning on four poles. Workmanlike and a little alarming: varnished wood, dull green and oxide-red steel, brass lamp, sun-bleached canvas. No lettering, numbers or logos, no crew.*
>
> It must be an original design. The only source is that description. It must not resemble any vehicle or character from a game, film or television programme; in particular nothing streamlined, no enclosed body, no face.
>
> Requirements beyond the instructions:
> - Six wheelsets: the two tyred axles and the four guide-wheel axles. `restsOnZM` is the two tyred axles, and all four guide axles lie between them (`checkTrucks` in `generators/pack.mjs` refuses a wheelset outside `restsOnZM` that belongs to no truck). No trucks, no rods; `"animation": "wheels"`.
> - The check in `generators/pack.mjs` wants every wheelset to touch the rail at X = ±0.665 and ±0.77 at the bottom of its tread, and nothing below rail-top but flanges: give each tyre a flat tread band that wide, and each guide wheel a tread and a flange as a rail wheel has.
> - Machine parts, all `"by": "revs"`, `"kind": "spin"`, `"axis": "z"`: `propeller` (blades and hub) at `"perMin": 900`, `pulley` (the big pulley on the propeller's shaft) at `"perMin": 900`, `flywheel` (the engine's flywheel and small pulley) at `"perMin": 2400`. Each node's origin is on its own shaft. The belt, the guard and the headlight are still, and none of them crosses the circle the blades sweep; the hub is at least 1.05 m above the rails.
> - No `exhausts`.
> - Draw the propeller as its two blades. No blur disc.
> - The triangle budget for a train starts at 15,000: spend it on the engine, the radiator, the tyres' tread and the frame's rivets and brackets.
>
> Reuse `generators/pack.mjs` (and anything in `generators/wagon-parts.mjs` that fits). Do not change their behaviour, and do not edit `src/`, `tools/`, `assets/`, `tests/` or any other pack. If a check in `pack.mjs` cannot be met by this vehicle, stop and say which and why; do not weaken it.
>
> Run `node generators/train-loco-prop.mjs` twice and confirm the two results are byte for byte the same. Report the numbers the instructions ask for, and every instruction you found ambiguous or had to guess at, so the instruction set can be fixed.

- [ ] **Step 1:** Send the brief; when it returns, run `node generators/train-loco-prop.mjs` twice yourself and compare `sha256sum packs/train-loco-prop/*`.
- [ ] **Step 2:** Check: `git status --porcelain` shows only the three new files; the manifest has `schemaVersion` 1.2.0, `couples: false`, `tyres: true`, `service: "light"`, six wheelsets with the four guide axles between the two in `restsOnZM`, three `moving` parts, `lengthM` between 4.2 and 4.9. If `lengthM` is not 4.5, put it in place of `LEN` in the approach tests of `tests/drive.test.mjs` and run them.
- [ ] **Step 3:** One look: `PORT=8124 tools/shot.sh t8-first 'loco=train-loco-prop&trains=1&crane=off&yard=off&cam=side&step=0'`. It loads with no console error and stands on the rails. (The full visual check is Task 9.)
- [ ] **Step 4:** Fix in `generators/INSTRUCTIONS.md` whatever Astra reported as ambiguous. Commit `The propeller trolley: pack train-loco-prop (generated)`.

**Acceptance:** steps 1 to 3 as written.

**Reviewer, look hardest at:** originality (the anti-goals in the spec) and that `generators/pack.mjs` is untouched; then the wheels in the still: tyres on the rail heads, guide wheels on the rails, nothing floating.

---

### Task 9: The trolley in the game: seen, run, documented

**Kind:** harder (judgement). **Hot files:** `src/main.js`, two lines (the function given to `buildCard` that makes the voice line, and the import it needs).

**Files:**
- Modify: `src/main.js`, `AGENTS.md`; and whichever file a failed check below points at (say which in the report)

- [ ] **Step 1:** In `src/main.js`, the card's voice line: an engine with a `drive` gets `voiceLine(voiceFor(engine, voices, { variant: voiceChoice(engine.drive) }))` even with `?voices=off` (its voice is not from the catalogue). `voiceChoice` is imported from `./settings.js`.
- [ ] **Step 2: Looks.** Four stills, and the page (no `step=` for the pairs: the propeller must be given time to turn):

```bash
Q='loco=train-loco-prop&trains=1&crane=off&yard=off&cam=side'
PORT=8124 tools/shot.sh prop-a "$Q&frames=20";  PORT=8124 tools/shot.sh prop-b "$Q&frames=50"
PORT=8124 tools/shot.sh prop-brick-a "$Q&track=brick&frames=20";  PORT=8124 tools/shot.sh prop-brick-b "$Q&track=brick&frames=50"
PORT=8124 tools/shot.sh prop-card "$Q&card=1";  PORT=8124 tools/shot.sh prop-cab 'loco=train-loco-prop&trains=1&cam=cab'
```

  Expected: in each pair the propeller's blades stand at different angles and `parts` differs; `machine.revs` is 0.25 or above; the trolley is recognisably the thing described, in both track looks; `prop-card.page.png` shows "Gadfly", "Drive: propeller", 30 kW, 2 kN, 140 km/h, 1.5 t and the synthesised voice line. Look at `prop-cab.png` and report what the cab view shows; do not edit `src/cameras.js`.
- [ ] **Step 3: Drives, on the default line.** Each with `loco=train-loco-prop&trains=1&yard=off&crane=off&step=0`; `s` is the followed train's in the state, metres from `start`; the lap is 3,474 m:

| Shot | More of the query | Expected in the state |
|---|---|---|
| `prop-10s` | `drive=1&warp=10` | `kmh` 17 to 23 |
| `prop-35s` | `drive=1&warp=35` | `kmh` 95 to 108 |
| `prop-fast` | `drive=1&warp=240` | `derailed` false, `express` true, `kmh` 138 or 139, `s` above 7,000 (two laps) |
| `prop-main` | `drive=1&points=fastIn:straight&warp=240` | `derailed` true, `s` 2,816 to 2,822: the R144 corner after the fast points |
| `prop-od` | `drive=1&od=1&warp=120` | `derailed` true, `s` 1,079 to 1,085: the first corner |
| `prop-alone` | `consist=train-wagon-van&service=freight&warp=60` | one vehicle, `service` `light`, status `non-stop` |

  Then with the crane and other trains: `PORT=8124 tools/shot.sh prop-crane 'loco=train-loco-prop&trains=1&yard=off&drive=1&points=fastIn:straight&warp=900&step=0'` (`clashes` 0, no console error; report whether the crane has it back on the rails) and `PORT=8124 tools/shot.sh prop-traffic 'loco=train-loco-prop&warp=1200&step=0'` (default trains, the trolley on its auto-driver: `clashes` 0, its `s` above 3,474).
  If `prop-fast` derails, or `prop-main` or `prop-od` come off anywhere else, report `s`, `kmh` and `points` and stop: do not change `tipsAt`, the law or the figures without the user.
- [ ] **Step 4: Drives, in a grown world.**

```bash
WAIT=600 PORT=8124 tools/shot.sh prop-world 'world=1&loco=train-loco-prop&trains=1&yard=off&accidents=off&drive=1&warp=900&step=0'
node tools/route-curves.mjs --express --world 1
WAIT=600 PORT=8124 tools/shot.sh prop-world-wreck 'scene=none&world=1&loco=train-loco-prop&trains=1&yard=off&crane=off&drive=1&warp=300&step=0'
```

  Expected: `prop-world` has `clashes` 0, no console error, `derailed` false, `kmh` 138 or 139, and `s` above the state's `lapM` plus 60 (once round at least: a trolley that never moved cannot pass). `prop-world-wreck` (accidents on, and `scene=none` so that the tool grows the very same line): `derailed` true, and `s` within 6 m beyond the start of the first R144 curve in the tool's list that ends beyond 1,867 m (3,009 m when this was planned). That is the outer line: in a grown world it has R144 corners, and flat out the trolley comes off at the first one.
- [ ] **Step 5: Nothing else changed.** `npm run test:all`; `node tools/check-voices.mjs`, `check-layout.mjs`, `check-signals.mjs`; `PORT=8124 tools/baseline.sh check`: PASS for all fourteen; every older generator rebuilds its pack byte for byte (`git status --porcelain packs/` empty); `git diff master --stat -- index.html src/cameras.js src/map.js` is empty.
- [ ] **Step 6: Sound, with the pack present.** The three variant renders and `tools/check-drone.mjs` again (the page now finds the manifest): three passes.
- [ ] **Step 7: `AGENTS.md`.** Useful URLs: `train-loco-prop` among the locomotives; `/?loco=train-loco-prop&drive=1` and `/?world=1&loco=train-loco-prop`; `?try=prop:rasp`. A Known gaps entry for the trolley: seen in stills only and nothing driven by hand; the voice measured, not heard, and `putter` the default only until the user chooses; its horn is the plain steam whistle; no exhaust smoke; the propeller has no blur at speed; trains running by themselves are driven by the piston law; flat out from the default start it reaches the fast line and stays on, but from other starting places, and anywhere in a grown world, it can meet an R144 corner at tipping speed (wanted: `memory/accidents-wanted.md`); the margins are thin (it settles at 138.5 km/h and tips at 137.1 on an R144), so changing its figures on the card changes where it comes off.
- [ ] **Step 8:** Commit `The propeller trolley runs: seen in both track looks, driven headless, documented`. Report: every still looked at, every number, and plainly that stills are stills and that the sound was measured, not heard.

**Acceptance:** every expectation in steps 2 to 6.

**Reviewer, look hardest at:** the stills themselves (open them), the `s` of each wreck against the corners `tools/route-curves.mjs` lists, and the Known gaps entry for anything claimed that was not done.

---

## Deferred

To plan 2 (the turbine engine):
- The `turbine` law, the `steam` state, and `revs` for a turbine (road speed over top speed).
- "Stored pull is never a surprise": dropping stored states when the reverser moves or the train changes hands (nothing is stored for a propeller beyond a second).
- The exhaust types `plume` and `gush` (the trolley has no smoke).
- A wheelset marked `"jackshaft": true`, and its allowance in `generators/pack.mjs`.
- The turbine's voice and its variants; rod clank.

To plan 3 (the atomic engine):
- The `atomic` law and the `pile` state; `safety` lifting while the pile is hotter than the regulator asks.
- `glows` in a pack, and its check.
- A drone plan that keeps its exhaust beats, muffled (`beats` is there and is false for the trolley).

To neither yet: a blur disc for a fast propeller or fan; a horn for the trolley; measuring a real aero-engine for the catalogue.

## Assumptions (override any of them)

1. The trolley's figures: 30 kW, 2 kN, 1.5 t, 140 km/h, all estimates, chosen to meet the spec's times.
2. Its thrust halves between 72% and 80% of top speed. Invented, to get it past the two main-line corners before the fast points; it costs nothing below 100 km/h.
3. "Flat out it takes the fast line and stays on" is made true from the default start. From other starting places (`?s=`, a train taken over part-way round) and in a grown world, a flat-out trolley can meet an R144 corner at tipping speed and come off. Intended: accidents are wanted.
4. The trolley has no exhaust smoke, so `plume` and `gush` wait for the turbine.
5. Its engine turns at 2,400 rpm and fires twice a turn (four cylinders), its propeller at 900 rpm. Invented.
6. Three variants, `putter`, `drone`, `rasp`; `putter` is the default provisionally, until the user has listened. `?try=prop:rasp`; the setting is `voiceProp`; choosing in the panel clears `?try=` for that visit. "Back to defaults" resets the choice too.
7. A continuous voice at full revs is half as loud (root mean square) as one plain exhaust beat at full work. A starting point for the user's ear.
8. The trolley's horn is the plain steam whistle for now.
9. The trolley runs only when asked for with `?loco=`: it is not in the default traffic or on shed.
10. `revs` is "in use" whenever the train is not derailed: an auto-driven trolley idles at a stand.
11. `draught` is worked out for every engine now (nothing reads it until the turbine, apart from a pack's own parts).
12. Train packs get `rock`, and a `slide` that goes to and fro, as scene props have, besides the `slide` that follows a state.
13. "At a stand with the brake full on, no engine moves" is enforced for engines with a `drive`. Piston engines are left exactly as they are (the controls cannot open the regulator with the brake full on).
14. With the reverser back the trolley is pushed at 0.15 m/s² at most, fading out by 8 km/h.
15. Packs using `moving`, `couples` or `tyres` are `schemaVersion` 1.2.0.
16. `RANGE` steps become 2 kW, 1 kN and 0.5 t, which keep every value the old steps reached.
17. The Gadfly's roster entry lands in Task 2, before its pack (Task 8), on the same branch.
18. Two dev options are added to the game for checking: `?step=` and `?od=`.
19. Branch `odd-engines-1`, worktree `.claude/worktrees/odd-engines-1`, server on port 8124.

## Checked while planning

- The corners and points of the default line (R144 at 1,079 to 1,144 m and 1,672 to 1,737 m, `fastIn` at 1,774 m, R160 only on the outer line, lap 3,474 m) and of world 1 grown with no scene (first R144 on the flat-out route at 3,009 m, lap 11,938 m): by walking the compiled layout in Node.
- The law's figures (10.3 s, 34.0 s, 138.47 km/h, tipping speed at 1,871 m; 571 m in overdrive): by simulation at 1/60 s and at 0.05 s.

## Not verified while planning

- That with `?step=0` two runs of unchanged code give the same state, the same picture and the same seeded renders. Task 1 proves it, records a floor for pictures if they are not identical, or stops.
- That every existing generator rebuilds its pack byte for byte today. Task 4 step 1 proves it or stops.
- That the game's warp agrees with the Node simulation to the metre (the same arithmetic, but through `Train.update`). Task 9 step 3 tells.
- That `scratch/yard-couples.js` can stand an engine behind a cut as written. Task 5's control run tells.
- That `src/sound.js` as it now is on master can be driven in Node with a stand-in audio context. Task 7's tests tell.
- That a pneumatic tyre can meet the wheel check in `generators/pack.mjs` with a flat tread. Astra is told to stop and say if not.
- What the cab view makes of a 4.5 m vehicle. Task 9 looks and reports.
- The museum page itself: the 140 km/h of the Aerowagon is taken from the spec.

## Risks

- **Master is moving under five files this plan edits.** Small separate hunks; no rebase unless forced, and then the baseline is made again (Global Constraints).
- **Thin margins.** Leaving the second corner at 136.0 km/h against 137.1; settled at 138.5 against 137.1. Held by Node tests on the real layout; a change to resistance, to the law, to the figures, to the layout before `fastIn` or to the trolley's length moves them.
- **Float identity of the piston law.** The test compares to the last digit against a copy of today's code; the baseline is the second line of defence.
- **Oscillator lifetimes in `src/sound.js`** on a variant change or a re-fit when the catalogue loads. Counted by test.
- **Small-model builders and `src/train.js`.** Three tasks in one 870-line file; each names its lines and ends with the baseline check.
- **Astra and the 15,000-triangle floor** on a 4.5 m vehicle: the brief says where to spend them.
