# Odd Engines 2: The Turbine Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The steam turbine engine `train-loco-turbine` ("Spindle") runs: its own driving law (`turbine`), a `steam` state three seconds behind the regulator, a jackshaft and coupling rods, fans that turn with the draught, a steady plume and a gush of steam at starting, and a continuous voice in three variants. Every existing engine, the propeller trolley now included, looks, sounds and drives exactly as before.

**Architecture:** Plan 1's shape, with its review's debts paid first. A drive becomes one row of one table in `src/drive.js` (its word, its law, and what each state of its machine follows), and a drone's levels in `src/voices.js` are reckoned from the whole machine state, so this plan and plan 3 add rows, not branches. `src/train.js` and `src/sound.js` only ask the pure modules and move nodes.

**Tech Stack:** Plain ES modules (no build step), three.js, Web Audio, `node --test`, headless Chrome through `tools/shot.sh`, `tools/voice-render.sh` and `tools/page-eval.sh`, Python through `uv`.

**Spec:** `docs/superpowers/specs/2026-12-25-odd-engines-design.md` (binding): the machine-state table, "Driving laws", "Smoke and steam", "Small things" (jackshaft), "Auto-driver", and "2. The turbine engine". Also `AGENTS.md`, `generators/INSTRUCTIONS.md`, `memory/sound-by-ear.md`, `memory/accidents-wanted.md`, and plan 1 (`docs/superpowers/plans/2026-12-25-odd-engines-1-shared-and-trolley.md`), whose "Deferred" list this plan works off.

**The user's note of 2026-12-26:** "the steam turbine locos are famously not efficient so we may need to gerry rig the numbers a bit". Read here as: the law and the figures need not reproduce a real turbine engine's poor showing. The character stays (lag, a happy band from half speed up, jank to watch); it must start a train, reach a worthwhile speed and reward being driven well. Every figure says in a comment whether it is published, an estimate, or rigged for play. The numbers a builder may tune, and the windows the runs must land in, are in "Decisions pinned here".

## Global Constraints

- One worktree, one branch, strictly in task order 1 to 9: `/home/paseo/.paseo/worktrees/0ry6jdgo/odd-engines-2`, branch `odd-engines-2`. Nothing runs in parallel: tasks share files, the git-ignored baseline in `scratch/` and one port.
- The orchestrator runs this worktree's dev server on port **8124** (8123 is the user's, another checkout). Builders never start or stop a server. Every browser tool is prefixed `PORT=8124`. One Chrome tool at a time.
- **Builders are text-only. Never open a picture** (`.png`, `.jpg`): a session that opens one dies. A task that makes stills reports the state JSON `tools/shot.sh` prints and lists the picture files; the orchestrator looks. Each such task says what the orchestrator must see.
- Old engines must not change, the trolley included. Task 1 records the proof before any `src/` file changes; tasks 2, 3, 4, 5, 6, 7 and 9 end with `PORT=8124 tools/baseline.sh check` (about nine minutes) printing PASS for every item. Never edit an existing test to make it pass; defaulted helper parameters and Task 3’s explicit extensions to the three export assertions are allowed. Keep long tool logs under `scratch/` and report the checks and differences.
- This plan does **not** touch `src/shunt.js`, `src/yard.js` or re-railing (`_wreck`, `breakdown()`), so the baseline keeps `yard=off&crane=off`. A task that finds it must touch one of them stops and reports: baseline items with the yard and the crane on come first.
- **Master is moving** (scenery, worlds, sky). Do not merge unless a task cannot go on without something master has since committed. When it must be merged: `git merge master` (never rebase), `npm run test:all`, then look at what came in with `git diff --stat ORIG_HEAD HEAD`. If it touches `src/train.js`, `src/sound.js`, `src/voices.js`, `src/drive.js`, `src/smoke.js`, `src/shunt.js`, `src/yard.js` or a locomotive pack, the baseline is void: record it again from master plus this branch's instruments in a throwaway worktree (`git worktree add scratch/base-wt master`, copy this branch's `tools/baseline.sh` and `tools/same-state.mjs` in, link `node_modules`, the orchestrator serves it on 8125, `PORT=8125 tools/baseline.sh record` there, copy its `scratch/baseline/` over this one, `git worktree remove`), then `PORT=8124 tools/baseline.sh check` here before any further work. If it changes pictures only (scenery, sky, worlds), states and sounds must still PASS and picture FAILs are reported, not chased.
- Commit locally after each task. Never push, deploy or publish. Do not touch `master` or another worktree.
- Python through `uv` only. Never the system temp directory: use `scratch/`.
- Original work only. Spindle is designed after real engines in Douglas Self's museum and copies none; nothing from any game, film or television programme.
- No recordings are played. No agent can hear: say "measured, not heard". Every voice ships in switchable variants with a provisional default (`memory/sound-by-ear.md`).
- `generators/INSTRUCTIONS.md` and `AGENTS.md` change in the task that makes each thing true. `moveRod` in `src/train.js` and "Wheels and rods" must agree exactly: this plan does not change `moveRod`, and Task 5 says so in the contract.
- Generated packs are reproducible: never hand-edit a `model.glb`. A change to `generators/pack.mjs` must leave every existing pack byte for byte the same.
- Do not read or print `.env`. Do not stop or reconfigure other workloads.

## Review Focus

1. An engine with no drive, and the trolley, after the table replaces the branches: the machine has exactly the keys it had (`revs`, `draught`; no `steam`), stepped by the same arithmetic (Task 2 tests against a copy of today's `stepMachine`; the baseline's trolley items).
2. A drive named in a roster entry (the card stores only the name and figures, `src/roster.js:132–146`) that the table does not have (`'atomic'` before plan 3, `'constructor'`): piston law, no stored state, not held by its brake, fed the shown throttle on auto (Task 2 `hasDrive` tests).
3. Stored pull: regulator shut at a stand gives no pull whatever `steam` is; the reverser moved, or the train changing hands, drops `steam` to the regulator at once (Task 3 tests, Task 4 Node fixture, Task 9 page script).
4. The card dragged to any corner of `RANGE` with `drive: 'turbine'`, overdrive on or off, either way: the pull is finite, never negative, nothing at or above the applicable limit (Task 3 sweep).
5. A pack with a jackshaft: nothing else about wheels is loosened. A rail wheelset still has to stand on the rails; a jackshaft may not be what the vehicle rests on (Task 5 tests).
6. A voice choice that names nothing, for the new drive too; and a drive in `DRONES` with no `voice<Drive>` in `DEFAULTS` is now a failing test, not a silent selector (Task 6).

---

## File Structure

| File | Responsibility | Task |
|---|---|---|
| `tools/baseline.sh`, `tools/same-state.mjs` | The trolley joins the baseline (three shots, four renders); `machine` and `parts` are compared | 1 |
| `src/drive.js`, `tests/drive.test.mjs` | One table of drives; `hasDrive` exported and used everywhere (2). The `turbine` law, `steam`, `dropStored` (3). Measured length in the tests if needed (9) | 2, 3, 9 |
| `src/roster.js` | The Spindle entry | 3 |
| `src/train.js`, `tests/train-parts.test.mjs` | Feeds speed to `stepMachine` (2), drops stored states when the reverser moves or the train changes hands; exhaust types `plume` and `gush` | 2, 4 |
| `src/main.js` | Nothing, unless the shot state needs it (it already copies the whole machine) | none |
| `generators/pack.mjs`, `tests/pack.test.mjs`, `tests/train-parts.test.mjs` | `"jackshaft": true`; the wheel check made a function; schema 1.3.0 | 5 |
| `generators/INSTRUCTIONS.md` | `by: "steam"` (3); `plume`, `gush` (4); jackshaft (5); any ambiguities found in generation (8) | 3, 4, 5, 8 |
| `src/voices.js`, `tests/voices-drone.test.mjs`, `voices/README.md`, `src/settings.js`, `tests/settings.test.mjs` | A drone's levels read the whole machine; `DRONES.turbine`; `rodClank`, `voiceTurbine` and the defaults check | 6 |
| `src/sound.js`, `src/ui.js`, `index.html`, `tools/voice-test.html`, `tests/settings.test.mjs`, `tests/sound-drone.test.mjs` | the choice gets a place of its own; rod clank; the render's machine comes from `src/drive.js` | 7 |
| `generators/train-loco-turbine.mjs`, `packs/train-loco-turbine/` (new) | The pack (Astra) | 8 |
| `AGENTS.md` | Tasks 1, 3, 4, 5, 6, 7, 9, each its own paragraphs | |

`src/smoke.js` is not edited: a type is how `Train._puff` in `src/train.js` calls `Smoke.emit`, and the pool needs nothing new.

## Order

`1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9`. Sessions: **A** = 1, 2, 3. **B** = 4, 5. **C** = 6, 7. **D** = 8 (Astra, sent by the orchestrator). **E** = 9.

## Decisions pinned here

Worked out with `node scratch/plan2/turbine-numbers.mjs` (git-ignored; it holds the law as written below and runs it at 1/60 s and at the warp's 0.05 s over the compiled default line). Keep the script: a builder who must retune runs it with the new numbers first.

**Spindle's figures.** `powerKW: 1790, effortKN: 180, topKmh: 145, weightT: 168, drive: 'turbine'`, no `tipsAt`, no `facts`, no `kinId`.

| Figure | Standing | Source |
|---|---|---|
| 2,400 hp (1,790 kW) at 7,060 rpm, "corresponding to running at 62 mph" | published | Douglas Self, "The LMS Turbomotive 6202" (museum page, kept under `scratch/research/douglas-self-text/turbom_turbom.txt`); the same in the English Wikipedia article "LMS Turbomotive" (read 2026-12-26) |
| Engine 110.55 long tons (112.3 t) | published | Wikipedia infobox, "Loco weight (orig.)" |
| Tender 56 t, so 168 t | estimate | not in either article |
| Effort 180 kN | estimate | not in either article for the turbine engine; the rebuilt piston engine's 41,536 lbf (184.76 kN) is published there |
| Top speed 145 km/h | estimate | not in either article |
| Drivers 6 ft 6 in (1.981 m), 4-6-2 | published | Wikipedia infobox; used for the pack's wheels |
| The law's shape (`weak`, `fullAt`) | rigged for play | real value not known; a real turbine was poor at low speed and part load, ours is let off lightly (the user's note) |

The LMS Turbomotive stays the reference even though its set of figures is incomplete: the orchestrator's decision of 2026-12-26 (the user may override it), on the strength of the user's note about rigging the numbers. This deliberately departs from the design’s fallback to the Krupp-Zoelly figures (spec lines 264–266). Keep the published power and engine weight, the three estimates, and the law’s shape rigged for play. No more lookups.

**The turbine law.** `x = v / top`, `top = topSpeed(engine, overdrive)`, `E` and `P` the effort and power (times `OVERDRIVE` in overdrive), `W = weightT + trailT`, `steam` the finite `machine?.steam` clamped to 0..1 (0 if absent or non-finite):

```
TURBINE = { weak: 0.4, fullAt: 0.5, fade: 0.01, back: 0.3, backKmh: 30 }      MACHINE.steamS = 3, MACHINE.gearS = 0.3
force    = min(E, P / max(v, 1))                                             // the piston law's force
rise(x)  = weak + (1 - weak) * min(1, x / fullAt)                            // 40% at a stand, all of it from half speed
forward  = steam * rise(x) * force / W * clamp((1 - x) / fade, 0, 1)         // no fade until the last 1% of top speed
limit    = min(top, backKmh / 3.6)
backward = steam * min(back * weak * E, back * P / max(v, 1)) / W * clamp((limit - v) / 0.5, 0, 1)
nothing  when v === 0 and the regulator is 0 (whatever steam is left), and when v === 0 with the brake full on (handPull's rule)
```

The reverse turbine has 30% of the forward starting effort and 30% of the power available, each a separate ceiling. Overdrive raises the figures but never the 30 km/h ceiling. As built the effort ceiling binds all the way to the reverse fade, so the times and settled speeds stand. The guarantee at every card setting is zero **pull** at and beyond the limit. Leave the speed integration in `src/train.js:817–825` alone. A single step with absurd figures (1 t, 500 kN) may overshoot.

**What that gives** (Spindle; s is metres from `start`, the run beginning at 60 m; table at 1/60 s, the 0.05 s warp agrees to about 0.1 s and 2 m):

| | Light engine | With the default four coaches (160 t) | The Pacific, piston law, four coaches |
|---|---|---|---|
| 30 km/h | 18.6 s | 34.1 s | 18.3 s |
| 60 km/h | 31.7 s | 60.4 s | 41.8 s |
| 100 km/h | 57.0 s (863 m) | 114.0 s (1,733 m) | 103.8 s |
| 140 km/h | 99.8 s | 222.1 s | never (settles at 132.5) |
| settles flat out | 144.58 km/h | 144.19 km/h | |
| reverse settles (speed magnitude) | 29.79 km/h | 29.60 km/h | |

Force at full steam, light: 72.0 kN at a stand, a peak of 125.3 kN at 35.8 km/h, 124.9 kN at 36 km/h, 88.9 kN at 72.5 km/h (full power from here, equal to `pistonPull` through 143.55 km/h), 3.1 kN at 144.9 km/h, 0 at 145. `steam` is 0.2835 one second after the regulator opens, 0.6321 after three, 0.9502 after nine. Shut off at 100 km/h with four coaches it still pulls 0.072 m/s² three seconds later and gains 0.9 km/h before it starts to slow: shut off early. The piston fade runs from 100% to 104% of top (`src/drive.js:42–46`), the turbine’s from 99% to 100%. With four coaches in reverse at 0.05 s a step, expect −6.209 m/s after 120 s and −8.222 m/s after 210 s.

**Derailing.** Default `tipsAt`: 177.01 km/h on an R144, 186.59 km/h on an R160. As built, flat out on the two running routes tested below, light or with four coaches, Spindle never reaches either without overdrive. This says nothing about changed card figures, buffers or points thrown under a train. In overdrive (top 246.5 km/h):

| Run | Comes off |
|---|---|
| light, flat out (fast line) | R160 at 2,816 m, at 200.9 km/h |
| light, held to the main line | R144 at 2,816 m, at 200.9 km/h |
| four coaches, held to the main line | R144 at 4,553 m, at 181.8 km/h (4.8 km/h over) |
| four coaches, flat out (fast line) | R160 at 5,168 m, at 188.1 km/h: only 1.5 km/h over, so the game may carry it to the next R160 at 6,319 m |

**"Fun to drive, janky to watch" as checks.** The spec's words: "interesting (janky) to observe and fun to drive", and the anti-goal "a driving law so awkward that the engine is a chore. Each should take a minute to learn."

- *Fun* (Task 3 tests, Task 9 runs), with four coaches: 30 km/h in 28 to 40 s (slower away than the Pacific's 18 s: that is the character); 100 km/h in 100 to 130 s (no more than a quarter slower than the Pacific); 60 to 100 km/h quicker than the Pacific (53.6 s against 62.0 s: the happy band rewards holding it there); settles between 143 and 145 km/h; as built, stays within 30 km/h in reverse and never derails without overdrive on those running routes.
- *Janky* (Task 9 stills): at a stand the four tender fans, the drum and the smokebox fan are already turning (draught 0.15) and stand at different angles in two stills; moving, the jackshaft and coupling rods have turned; starting after a stand there is a low white cloud at the gear case and a grey stream at the chimney; no puffs in time with the wheels, ever.

**What a builder may tune, and only these:** `TURBINE.weak`, `TURBINE.fullAt`, `MACHINE.steamS`, and Spindle's `effortKN` (an estimate). Only if a window above is missed in the game; run the scratch script with the new numbers first, land every window, change the pinned test values in the same commit, and report old and new. `fade`, `back`, `backKmh`, power, weight and top speed are not tuned.

**The drive table** (`src/drive.js`). One row a drive; a drive not in it (or none) is the row `''`:

```js
const DRAUGHT = { state: 'draught', seconds: MACHINE.draughtS, target: s => Math.max(MACHINE.stand, s.throttle) };
const TABLE = {
  '':      { machine: [{ state: 'revs', seconds: MACHINE.revsS, target: () => 0 }, DRAUGHT] },
  prop:    { word: 'propeller', law: propPull,
             machine: [{ state: 'revs', seconds: MACHINE.revsS, target: s => Math.max(MACHINE.idle, s.throttle) }, DRAUGHT] },
  turbine: { word: 'steam turbine', law: turbinePull,                                        // Task 3
             machine: [{ state: 'revs', seconds: MACHINE.gearS, target: (s, engine) => { const top = topSpeed(engine, false); return top > 0 ? clamp(Math.abs(s.speed || 0) / top, 0, 1) : 0; } },
                       { state: 'steam', seconds: MACHINE.steamS, stored: true, target: s => s.throttle },
                       DRAUGHT] },
};
export const DRIVES = Object.fromEntries(Object.entries(TABLE).filter(([, row]) => row.word).map(([drive, row]) => [drive, row.word]));
export const STATES = [...new Set(Object.values(TABLE).flatMap(row => row.machine.map(m => m.state)))];
```

`stepMachine(machine, engine, s, dt)`, `s = { throttle, derailed, speed }`: first normalise `s.throttle` as today (`clamp(s.throttle || 0, 0, 1)`) for every target. Then every state of the engine's row moves to its target (0 when derailed) by `x += (target - x) * (1 - exp(-dt / seconds))`; `machine` null starts at the targets. A machine has exactly its row's keys. The turbine's `revs` is road speed over top speed (it is geared to the wheels), smoothed by 0.3 s so that a derailment runs it down instead of stopping it dead; in overdrive it stays at 1 above the engine's own top speed.

**Stored states.** `dropStored(machine, engine, throttle)`: every state of the engine's row marked `stored` becomes `min(itself, clamp(throttle, 0, 1))` (use 0 for a missing or non-finite throttle); a no-op for a null machine or a row with none. Return the machine. `Train.update` assigns the result before stepping the machine, using the incoming regulator, when `auto` or `dir` is not what it was on the last frame. Re-railing already gives the machine `restMachine`.

**The auto-driver.** Unchanged: it drives by `pistonPull`, and is not held back by `steam`, the weak start or the reverse turbine. The machine follows `machineThrottle`, which now asks `hasDrive(engine)`: on auto, not braking, the larger of the shown throttle and speed over top speed. Spindle cruising at the auto-driver's 22 m/s therefore has `revs`, `steam` and `draught` all near 0.546: fans turning, whine at 765 Hz, plume at about half strength. Braking to a stop they fall to 0, 0 and 0.15.

**Exhaust types** (in `Train._puff`, `src/train.js`):

- `plume`: with `d = machine.draught` (0 with no machine): nothing when `d < 0.02`; otherwise one puff every 0.08 s from `positionM`, rising at `2 + 5d` m/s, horizontally a quarter of the vehicle’s forward velocity plus independent X and Z jitter of ±0.8 m/s, 0.45 m growing to `0.45 * (5 + 5*d)` m, living `2 + 1.5d` s, opacity `0.12 + 0.4d`, shade 0.6 (grey: on a condensing engine no exhaust steam goes up the chimney, only the fire's gases). It never looks at the wheels.
- `gush`: only while `this.drains > 0` (the 30 m after a stand of more than 12 s that opens a piston engine's drain cocks; a new train starts with `stood = 20`, `drains = 0`) and not derailed: 14 puffs a second from `positionM`, each thrown level to one side or the other (alternately) at 2 to 4 m/s and rising at 0.3 m/s, 0.4 m growing to 3.2 m, living 1.8 s, opacity 0.45, shade 1. `src/train.js:938–940, 992` already gives the rule. Below 0.2 m/s in magnitude, `stood` grows and `drains` stays as it was, so a brief stop within the 30 m keeps the gush going. At 0.2 m/s or faster either way, a stand strictly over 12 s resets `drains` to 30, then `stood` clears and `abs(ds)` comes off the counter down to zero. No second rule for the turbine.
- Both count as steam for the sound's standing hiss (any exhaust that is not `diesel` does already).

**Jackshaft** (contract and check; no change to `moveRod` or to how `src/train.js` loads wheelsets). In `wheelsets`: `{ "node": "wheelset_3", "zM": 5.9, "radiusM": 0.99, "jackshaft": true, "axleYM": 0.99 }`. It carries no rail wheels. `radiusM` is the radius of the rail wheels its rods couple it to, so the engine turns it exactly as it turns them; `axleYM` is the height of its shaft, and the node stands at `[0, axleYM, zM]`. The check: `jackshaft` boolean if given, `radiusM` finite and positive, `axleYM` finite and above 0; some rail wheelset of the pack has the same `radiusM`; a nonempty mesh whose whole swept circle stays at or above Y = 0.1; it touches no rail (the contact test is skipped for it and nothing else); it is in no truck, is neither end of `restsOnZM` nor of a truck's, and is left out of the "unassigned axle" test (it rests on nothing). Schema 1.3.0 comes first for a train with a jackshaft or a moving part `by: "steam"`. Exhaust types alone do not raise the version. Otherwise keep the present 1.2.0, 1.1.0 and 1.0.0 rules.

**Spindle's voice** (`DRONES.turbine`, label `steam turbine and fans`, `beats: false`): five layers, reckoned from `r = revs`, `st = steam`, `d = draught` (each clamped 0..1), `L` the plan's level and `s0..s4` the shares:

| Layer | Kind | Follows | hz | rms |
|---|---|---|---|---|
| `whine` (the gears) | tone, harmonics `[1, 0.4, 0.15, 0.06]` | road speed; louder under steam | `max(1, 1400 r)` | `L s0 min(1, r / 0.08) (0.45 + 0.55 st)` |
| `blades` (the turbine) | tone, `[1, 0.2, 0.05]` | road speed and steam | `max(1, 3100 r)` | `L s1 r (0.3 + 0.7 st)` |
| `roar` (the smokebox fan) | noise, bandpass, q 0.8 | the regulator, through `draught` | `350 + 450 d` | `L s2 d^1.5` |
| `hum` (the condenser fans) | tone, `[1, 0.5, 0.3, 0.15, 0.08]` | `draught`; there at a stand | `55 + 35 d` | `L s3 (0.5 + 0.5 d)` |
| `rush` (steam at the chimney and blades) | noise, bandpass, q 0.5 | `steam` | `2200 + 800 st` | `L s4 (0.25 + 0.75 st)` |

Variants, as figures for (whine, blades, roar, hum, rush) and how loud the rod clank is: `whine` (0.80, 0.40, 0.45, 0.35, 0.30; clank 1), `rush` (0.40, 0.25, 0.70, 0.40, 0.55; clank 0.5), `sing` (0.50, 0.80, 0.35, 0.30, 0.30; clank 0). `whine` is the default provisionally. With everything at 1 the whole has half the root-mean-square level of one plain exhaust beat, as the trolley's does. All invented: the museum says nothing about sound. A missing machine (`null`, as for a wreck or the render’s lead-in) has finite frequencies and zero gain and RMS on every layer. A machine object, even with all three fields zero, keeps the hum and rush floors. At rest the draught is 0.15.

**Rod clank.** `rodClank(speed)`: null below 0.3 m/s or at 9 m/s and above; otherwise `{ freq: 700, q: 4, decay: 0.09, gain: 0.25 * min(1, (9 - speed) / 7) }`: full up to 2 m/s, gone by 32 km/h. A dull knock, not a clap (`memory/sound-by-ear.md`: the user dislikes sharp, bright beats). Played twice a turn of the first rod's wheelset, times the variant's `clank`, in the mix only (no solo part).

**Doppler and noise.** Left as it is: a drone's noise is shifted by playback rate, not at its band-pass centre. The roar and rush are wider than their own centre frequency (q 0.8 and 0.5) and a closing speed of 145 km/h gives about 13.4% upward shift (`340 / (340 - 145 / 3.6)`, `src/sound.js:368`); the three tones carry it properly. Moving the centre would also change the trolley's wash, without a listening test to justify it.

**Far off.** Beyond 300 m a generated vehicle with a stand-in and LOD enabled is drawn from it, which animates nothing: Spindle's fans, drum and rods stand still there. Accepted; recorded in Known gaps in Task 9.

---

### Task 1: The baseline, recorded here before anything changes, with the trolley in it

**Kind:** small, but everything rests on it. **Changes no file under `src/`.**

**Files:**
- Modify: `tools/baseline.sh`, `tools/same-state.mjs`, `AGENTS.md` ("Checking your work": the count of items, what is compared)

- [ ] **Step 1:** `npm install` if `node_modules` is missing. `npm run test:all`: PASS. `node tools/check-voices.mjs`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs`: exit 0. `curl -sf -o /dev/null http://127.0.0.1:8124/index.html` succeeds (if not, ask the orchestrator for the server; do not start one).
- [ ] **Step 2: `tools/same-state.mjs`** also compares `machine` and `parts` in both files. Require both keys, compare `machine` structurally with `isDeepStrictEqual` from `node:util` (same keys and exact values, regardless of insertion order), and compare `parts` in order as saved (`src/main.js:667` rounds to three decimals, so the Node tests still check the unrounded motion). After step 4 check by hand: a copy of a `.done` with one `machine.draught` digit changed makes it print the difference and exit 1.
- [ ] **Step 3: `tools/baseline.sh`.** Three more shots and four more renders; a render line may carry a sixth field, the `TRY` value, and then the file read back is `scratch/voices/<engine>-<part>-<variant>.wav` and the matching `.json` (`tools/voice-render.sh:23`). Read field six in both loops, set `TRY` explicitly to that value or empty and `NAME` to empty for each call, and use the suffix `-${TRY##*:}` only for a nonempty choice. Copy both files to the baseline under the item’s name. Keep `SEED=7`. Give each new shot a third field of `120` for `WAIT`. Use these items:

  | Name | What |
  |---|---|
  | `prop-drive` | `loco=train-loco-prop&trains=1&yard=off&crane=off&drive=1&warp=20&time=12&cam=side&step=0` (under the hand, revs up) |
  | `prop-auto` | `loco=train-loco-prop&trains=2&yard=off&crane=off&warp=300&time=12&cam=side&step=0` (the auto-driver's machine) |
  | `prop-wreck` | `loco=train-loco-prop&trains=1&yard=off&crane=off&drive=1&points=fastIn:straight&warp=110&time=12&cam=orbit&step=0` (lying off the R144 at 2,816 m, machine run down) |
  | `prop-drone-putter`, `prop-drone-rasp` | `train-loco-prop drone 0 1` with `TRY=prop:putter`, `TRY=prop:rasp` |
  | `prop-drone-idle` | `train-loco-prop drone 0 0` with `TRY=prop:drone` |
  | `prop-mix` | `train-loco-prop mix 30 1` (tyre hum, no joints, the Doppler shift on the drone) |

- [ ] **Step 4: Record.** Start with no `scratch/baseline` here (keep any earlier record aside), then `PORT=8124 tools/baseline.sh record`. Confirm from the files, not the pictures: `prop-wreck.done` has `trains[0].derailed` true (at 110 s the wreck has slid away from the track. Orbit follows the lead, side misses it. If the wreck or its view fails, report the state and stop); `prop-drive.done` has `machine.revs` above 0.9; `prop-auto.done` has `machine.revs` above 0.25. Then `node tools/check-drone.mjs scratch/baseline/prop-drone-putter.json` and the same for `rasp`: exit 0.
- [ ] **Step 5: Prove it steady.** `PORT=8124 tools/baseline.sh check` twice: PASS for all 21 items both times. If a state or a sound differs between runs of unchanged code, stop and report which and how.
- [ ] **Step 6:** `AGENTS.md`; commit `Baseline: the propeller trolley joins it (three shots, four renders), and the machine state and machine parts are compared`.

**Acceptance:** step 5; `git show --stat HEAD` names only the three files; `git log -1 --format=%H -- src/` is still the branch point's.

**Report:** the 21 PASS lines twice, the three figures of step 4, and the picture files written (unopened).

**Reviewer, look hardest at:** that nothing under `src/` changed before the record; that the new shots pass `require_view` honestly (the engine in the frame); that the `TRY` field cannot make two items read the same file.

---

### Task 2: `src/drive.js` becomes a table: one row a drive, one test of "has a drive"

**Kind:** harder (a restructure that must change nothing).

**Files:**
- Modify: `src/drive.js`, `tests/drive.test.mjs`; `src/train.js` (one line: `speed` passed to `stepMachine`)

**Interfaces (produced):** `export function hasDrive(engine)` (its `drive` is a string that is an own key of the table and has a law); `stepMachine(machine, engine, s, dt)` with `s = { throttle, derailed, speed }`; `TABLE` as pinned, **without** the `turbine` row and without `gearS`/`steamS` (Task 3); `DRIVES` and `STATES` derived from it and equal to today's (`{ prop: 'propeller' }`, `['revs', 'draught']`). `LAWS` goes. `handPull`, `brakeHolds`, `machineThrottle` and `stepMachine` all go through `hasDrive` or the row; `machineThrottle`'s `!engine?.drive` becomes `!hasDrive(engine)`.

- [ ] **Step 1: Write the failing tests** (new, at the end of `tests/drive.test.mjs`, adding a separate import of `hasDrive`):

```js
// today's stepMachine, copied before the change: the table must give the same numbers to the last digit
function legacyStep(machine, engine, s, dt) { /* copy src/drive.js:113–121 from 55a74d3, with a local MACHINE = { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2 } */ }
test('the table steps every roster engine exactly as the branches did', () => {
  for (const [id, e] of Object.entries(ROSTER)) for (const dt of [0, 1 / 60, 0.05, 0.1]) {
    let a = null, b = null;
    for (let i = 0; i < 400; i++) {
      const s = { throttle: [0, 0.3, 1, 0.6, -1, 2, NaN, undefined][i >> 5 & 7], derailed: i > 350, speed: i * 0.1 };
      a = legacyStep(a, e, s, dt); b = stepMachine(b, e, s, dt);
      assert.deepEqual(b, a, `${id} dt ${dt} frame ${i}`);
    }
  }
});
test('a machine has exactly the keys of its drive', () => {
  assert.deepEqual(Object.keys(restMachine(gadfly)).sort(), ['draught', 'revs']);
  assert.deepEqual(Object.keys(restMachine(pacific)).sort(), ['draught', 'revs']);
  assert.deepEqual(Object.keys(restMachine({ ...pacific, drive: 'nope' })).sort(), ['draught', 'revs']);
});
test('one test of "has a drive"', () => {
  assert.equal(hasDrive(gadfly), true);
  for (const e of [null, undefined, {}, pacific, { drive: 'nope' }, { drive: 'constructor' }, { drive: '' }, { drive: ['prop'] }, { drive: 7 }, { drive: true }]) assert.equal(hasDrive(e), false);
});
test('on auto, an engine whose drive the table does not have is fed the shown throttle', () => {
  for (const drive of ['nope', 'constructor', 7, true]) assert.equal(machineThrottle({ ...gadfly, drive }, { auto: true, throttle: 0.1, speed: 30, brake: 0 }), 0.1);
  assert.ok(machineThrottle(gadfly, { auto: true, throttle: 0.1, speed: 30, brake: 0 }) > 0.7);
});
```

- [ ] **Step 2: Run** `npm test`: the new tests FAIL (no `hasDrive` export; the truthy-drive cases).
- [ ] **Step 3: Implement** the table. Keep the old throttle normalisation before calling the targets, the `revs`, `draught` order and the arithmetic in `src/drive.js:113–121`. Use the fallback row for every unknown or non-string drive. The existing assertions at `tests/drive.test.mjs:504–507` already pin the exports. Keep `propPull` and every exported name and comment that is still true. In `src/train.js` add `speed: this.speed` to the object given to `stepMachine` (nothing reads it yet).
- [ ] **Step 4: Run** `npm run test:all`: PASS, with no existing test edited (`git diff -U0 tests/drive.test.mjs` shows additions only). `grep -n "engine?.drive\|\.drive ===" src/drive.js` finds nothing outside `hasDrive` and the row lookup.
- [ ] **Step 5:** `PORT=8124 tools/baseline.sh check`: 21 PASS.
- [ ] **Step 6: Commit** `drive.js: a drive is one row of one table (its word, its law, what its machine follows); one test of "has a drive"`.

**Acceptance:** steps 4 and 5.

**Reviewer, look hardest at:** `legacyStep` being a true copy of the old body; the arithmetic order inside the new loop (`x += (target - x) * k` with `k = 1 - Math.exp(-dt / seconds)`); `src/card.js:26–27` still reading `DRIVES` as a map of words (`src/roster.js` does not read it).

---

### Task 3: The `turbine` law, the `steam` state, stored pull, and Spindle's figures

**Kind:** harder. The law is pure. Node checks first, then the baseline.

**Files:**
- Modify: `src/drive.js`, `src/roster.js`, `tests/drive.test.mjs`, `generators/INSTRUCTIONS.md` ("Machine parts": `"steam"` in the list of `by`: steam at a turbine's blades, three seconds behind the regulator, decaying towards 0 when the regulator shuts; and `"revs"` now says: a propeller engine follows the regulator, a turbine the road speed), `AGENTS.md` ("Engines": the `turbine` drive, stored states)

**Interfaces (produced):** the `turbine` row and `TURBINE`, `MACHINE.steamS`, `MACHINE.gearS` as pinned; `export function dropStored(machine, engine, throttle)`; `STATES` is now `['revs', 'draught', 'steam']` (so `checkMoving`, and with it `generators/pack.mjs`, accepts `by: "steam"` from this commit, the same one that steps it. Task 5 sets its schema version before any such pack is made); `DRIVES.turbine === 'steam turbine'`; `ROSTER['train-loco-turbine']`:

```js
'train-loco-turbine': {
  name: 'Spindle', wheels: '4-6-2',
  kin: 'no one real engine; figures of the LMS Turbomotive, British turbine Pacific of 1935',
  // (the comment: the table under "Spindle's figures" in the plan, each line saying published, estimate or rigged for play)
  powerKW: 1790, effortKN: 180, topKmh: 145, weightT: 168,
  drive: 'turbine',
},
```

- [ ] **Step 1: Write the failing tests.** Give the helper `run` one new defaulted option, `trailT = 0` (pass it to `handPull` in place of the literal 0). Pass `speed: v` to `stepMachine` in the loop (`tests/drive.test.mjs:36–51`). Give `firstOver(trace, curves, engine, length = LEN)` the fourth argument and use `c.toM + length` at line 55. Leave the trolley’s `LEN = 4.8` at line 15 and all its callers alone. `const spindle = { ...ROSTER['train-loco-turbine'], id: 'train-loco-turbine' }`, `full = { revs: 1, steam: 1, draught: 1 }`, `pullAt = (kmh, o = {}) => handPull(spindle, { v: kmh / 3.6, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: full, ...o })`.

```js
test('the roster: Spindle is a turbine, with figures inside RANGE and on its steps', …);   // 1790, 180, 145, 168; no tipsAt, no facts
test('weak from rest, full power from half speed, fading over the last 1%', () => {
  near(pullAt(0) * 168, 72.0, 0.05); near(pullAt(35.8) * 168, 125.3, 0.05); near(pullAt(36) * 168, 124.9, 0.1);
  for (const kmh of [72.5, 100, 140, 143.5]) near(pullAt(kmh), pistonPull(spindle, kmh / 3.6, 0, false), 1e-12);
  assert.ok(pullAt(36) > pullAt(18) && pullAt(18) > pullAt(0));
  near(pullAt(144.9) * 168, 3.1, 0.1); assert.equal(pullAt(145), 0); assert.equal(pullAt(160), 0);
});
test('pull follows steam, not the regulator', () => {
  near(pullAt(80, { machine: { ...full, steam: 0.5 } }), 0.5 * pullAt(80), 1e-12);
  assert.equal(pullAt(80, { machine: { ...full, steam: 0 } }), 0);
  assert.ok(pullAt(80, { throttle: 0 }) > 0);                 // shut off at speed: what is at the blades still pulls
  assert.equal(pullAt(80, { machine: null }), 0); assert.equal(pullAt(80, { machine: {} }), 0);
  for (const steam of [NaN, Infinity, undefined]) assert.equal(pullAt(80, { machine: { steam } }), 0);
});
test('steam is about three seconds behind the regulator', () => { /* from rest, throttle 1: 0.2835 at 1 s, 0.6321 at 3 s, 0.9502 at 9 s, each within 0.002 */ });
test('revs are road speed over top speed', () => { /* stepped for 3 s at speed 20.14 m/s: revs within 0.001 of 0.5; at 80 m/s: within 0.001 of 1; with topKmh 0, missing or NaN: target 0; speed -10: positive; derailed: runs down to under 0.01 in 2 s */ });
test('a new turbine machine stands at rest', () => assert.deepEqual(restMachine(spindle), { revs: 0, steam: 0, draught: 0.15 }));
test('Spindle light: 30 km/h in about 19 s, 100 km/h in about 57 s', () => { /* run(spindle, { secs: 120 }): firstTime 30 within 17..21, 100 within 54..60 */ });
test('with four coaches: the windows of "fun to drive"', () => {
  const t = run(spindle, { secs: 600, trailT: 160 }).trace, p = run(pacific, { secs: 600, trailT: 160 }).trace;
  near(firstTime(t, 30), 34.1, 1.5); near(firstTime(t, 60), 60.4, 2); near(firstTime(t, 100), 114.0, 3);
  assert.ok(firstTime(t, 30) >= 28 && firstTime(t, 30) <= 40);
  assert.ok(firstTime(t, 100) >= 100 && firstTime(t, 100) <= 130 && firstTime(t, 100) <= 1.25 * firstTime(p, 100));
  assert.ok(firstTime(t, 100) - firstTime(t, 60) < firstTime(p, 100) - firstTime(p, 60));     // the happy band
  near(t.at(-1).v * 3.6, 144.19, 0.1);
});
test('flat out it settles just under its top speed and never above it', …);       // light 144.58 within 0.1; every trace point below 145
test('the reverse turbine: 30% of the pull at a stand, as built it stays within 30 km/h', () => {
  near(pullAt(0, { dir: -1 }), 0.3 * pullAt(0), 1e-12);
  /* run(spindle, { secs: 300, dir: -1 }): speed settles at -29.79 km/h within 0.1; trailT 160: -29.60; no point beyond -30 */
  /* At dt 0.05 with 160 t, check -6.209 m/s at 120 s and -8.222 at 210 s, within 0.01. */
});
test('regulator shut at a stand, it does not start, whatever steam is left', () => {
  assert.equal(handPull(spindle, { v: 0, throttle: 0, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: full }), 0);
  assert.equal(handPull(spindle, { v: 0, throttle: 0, brake: 0, dir: -1, trailT: 0, overdrive: false, machine: full }), 0);
});
test('at a stand with the brake full on it does not move, and is held on a bank', …);   // handPull 0 with throttle 1 and brake 1; brakeHolds true
test('stored pull is dropped to the regulator, never raised', () => {
  assert.deepEqual(dropStored({ revs: 0.4, steam: 0.9, draught: 0.7 }, spindle, 0.2), { revs: 0.4, steam: 0.2, draught: 0.7 });
  assert.deepEqual(dropStored({ revs: 0.4, steam: 0.1, draught: 0.7 }, spindle, 0.8), { revs: 0.4, steam: 0.1, draught: 0.7 });
  assert.equal(dropStored(null, spindle, 0), null);
  const g = { revs: 0.9, draught: 0.9 }; assert.deepEqual(dropStored({ ...g }, gadfly, 0), g); assert.deepEqual(dropStored({ ...g }, pacific, 0), g);
  for (const bad of [NaN, Infinity, undefined, -1]) assert.equal(dropStored({ revs: 0, steam: 0.5, draught: 0.2 }, spindle, bad).steam, 0);
  assert.equal(dropStored({ revs: 0, steam: 0.5, draught: 0.2 }, spindle, 7).steam, 0.5);
});
test('turbine pull is finite and nonnegative, zero from its limit onwards', …);
    // As at tests/drive.test.mjs:178–190, every RANGE corner, both overdrive settings, both directions,
    // steam 0, 0.5, 1. Include topKmh 25 too. Use SPEEDS plus the exact limit, 0.25 m/s below and above it,
    // and topSpeed itself. Reverse limit = min(topSpeed(e, od), 30/3.6). Test pull, not integrated speed.
test('the small turbine has its own power ceiling and fade', …);
    // Full steam, 20 kW, 500 kN, 168 t, top 145, no overdrive or load: at v=4 m/s reverse pull = 1.5/168.
    // With the as-built effort and power and tops 20, 25, 145, half the starting pull at limit - 0.25 m/s.
test('without overdrive it never reaches tipping speed, on either route, light or loaded', …);
test('in overdrive, light, it comes off at the corner at 2,816 m on either route', …);          // R160 on the flat-out route, R144 held to the main line; near(c.fromM, 2816, 2)
test('in overdrive with four coaches, held to the main line, it comes off at 4,553 m', …);      // near(c.fromM, 4553, 2)
test('the same at the warp\'s step of 0.05 s', …);                                              // the four-coach times within the same tolerances
test('on auto Spindle\'s machine follows the regulator that would hold its speed', () => {
  near(machineThrottle(spindle, { auto: true, throttle: 0, speed: 22, brake: 0 }), 22 / (145 / 3.6), 1e-12);
  assert.equal(machineThrottle(spindle, { auto: true, throttle: 0, speed: 22, brake: 0.3 }), 0);
});
test('the trolley and the piston engines have no steam', …);   // restMachine keys as Task 2; 'the table steps every roster engine exactly' now includes exactly `!e.drive || e.drive === 'prop'` (piston entries omit drive)
test('STATES names steam, and a moving part may follow it', () => { assert.deepEqual(STATES, ['revs', 'draught', 'steam']); assert.deepEqual(checkMoving([{ node: 'fan', kind: 'spin', axis: 'y', by: 'steam', perMin: 60 }]), []); });
```

  Use `const SPINDLE_LENGTH = 24` for now (Task 9 puts in Task 8’s measured `lengthM`). Pass that for light and `SPINDLE_LENGTH + 4 * (22 + 0.6)` for loaded (114.4 m here). `_tooFast` checks the whole train, gaps included (`src/train.js:335–346, 671–679`, `packs/train-coach-teak/manifest.json:20`). Use `routeCurves(net, { express: true, maxM: 16000, held })` with `held = []` or `['fastIn']`. Run long enough to pass the corners (500 s), at 1/60 and 0.05 s. Also check the loaded fast line’s first overspeed curve starts within 2 m of 5,168 in Node.

  Extend just the export expectations in the original Gadfly test (`tests/drive.test.mjs:504, 505, 507` at 55a74d3): append `'steam'` to `STATES`, add `turbine: 'steam turbine'` to `DRIVES` and `steamS: 3, gearS: 0.3` to `MACHINE`. Retain every old value and say why in the commit body. Keep Task 2’s comparison for all old engines.

- [ ] **Step 2: Run** `npm test`: FAIL.
- [ ] **Step 3: Implement** the row, `turbinePull`, `dropStored`, the roster entry with its comment and the agreed departure from the spec’s source rule. Guard absent and non-finite steam and drop throttles before clamping (`src/drive.js:25` propagates NaN). `dropStored` returns the machine. Keep the shut-regulator guard in `turbinePull` for both directions and the full-brake guard in `handPull`. Use the separate reverse effort and power ceilings and the lesser speed limit pinned above. Do not alter speed integration.
- [ ] **Step 4: Run** `npm run test:all` and `node scratch/plan2/turbine-numbers.mjs` (its figures and the tests' agree). `node tools/check-voices.mjs`: exit 0; report the line it prints for Spindle (no drone yet: Task 6).
- [ ] **Step 5:** `PORT=8124 tools/baseline.sh check`: 21 PASS. Update the two documents. Commit `The turbine law: weak from rest, full power from half speed, steam three seconds behind the regulator, a small reverse turbine; stored pull is dropped, never a surprise; Spindle's figures`.

**Acceptance:** steps 4 and 5; every pinned number met without retuning, or the retuning reported as "Decisions" allows.

**Reviewer, look hardest at:** the roster comment (three standings, nothing called published that is not in the table above); `dropStored` with a throttle that is not a number; the `v === 0 && throttle === 0` rule applying to both directions; that `revs` reads `topSpeed(engine, false)` and so cannot pass 1.

---

### Task 4: The train feeds the machine, drops stored pull, and makes a plume and a gush

**Kind:** harder (`src/train.js`, three small hunks).

**Files:**
- Modify: `src/train.js`, `tests/train-parts.test.mjs`, `generators/INSTRUCTIONS.md` ("Exhaust": the two types as pinned, and that a turbine has a chimney `plume` and no `steam` entry), `AGENTS.md` ("Engines": where stored pull is dropped, Asset packs: the exhaust types).

- [ ] **Step 1: Write the failing Node tests.** In `tests/train-parts.test.mjs` use the real `Train`, `buildTrack(DEFAULT_LAYOUT)`, `locate` and `buildPackVehicle` already imported there. Make a fresh `const t = new Train(track, [lead, ...coaches], [])` per case, with a 24 m lead and four 22 m coaches of `userData.weightT = 40` each. Import `engineFor` from `src/roster.js` and set `t.engine = engineFor('train-loco-turbine')`. Call `t.place(locate(track, 'start'))`, set `t.s = 60`, `t.auto = false`, `t.throttle = t.brake = 0` on the train and call `update(0)` to initialise it. Check `trailT === 160`. Use `update(0.05)` unless stated. No temporary pack or roster alias.

  - **Both handovers.** Open fully for 200 updates. Speed positive, steam 0.96 to 0.97. As in `src/main.js:396`, give it to auto with throttle and brake 0. Call `update(0)` and require steam exactly 0. On a fresh run let auto build positive steam, then take it back with throttle 0 and brake 1, `update(0)`, steam exactly 0. Snapshot numbers at each check. The incoming throttle is what counts: `_drive` can change the shown one later in the same update (`src/train.js:874–880, 896–900`).
  - **Stop and reverse.** From the 200-update manual run, shut off and brake fully until stopped (fail after 400 updates). Require speed exactly 0 and steam still positive. Change only `dir` to −1, `update(0)`, require steam 0. Speed stays exactly 0 for each of 100 more updates. Still manual, release the brake and open fully in reverse. After 2,400 updates expect −6.209 ±0.01 m/s, after 4,200 total −8.222 ±0.01 m/s, never derailed. Check also a hot machine at rest with no change of hands or direction and regulator shut: no start.
  - **Exhaust.** Give the lead a named turning wheel and no connecting rods or crossheads (`userData.cocks` empty). Give it `plume` and `gush` outlets at different heights, e.g. [0, 4, 3] and [0, 0.9, 2.5]. Record `t.smoke.emit(p, v, size0, size1, life, alpha, shade)` with copies of the vectors. Check position in world space, rise, size, life, opacity and shade as pinned. At rest for 4 s expect 50 grey emissions at draught 0.15 and no white ones. Below draught 0.02 none from the plume. With fixed draught and different wheel angles and speeds the count is unchanged. With drains open for 1 s expect 14 white emissions, alternating sides at 2 to 4 m/s. Count within one emission at dt 1/60, 0.05 and 0.1. Test the outlets directly with `t._puff(t.lead.userData, outlet, dt, 0)` for fixed inputs, and through `update` for the following transitions.
  - **Drain counter.** Initially stood 20 s, drains 0. Check below 0.2 m/s and at 0.2 (use a zero-time update at the boundary), exactly 12 s and just over 12 s stood, in both directions. At opening the first distance travelled already comes off the 30 m. A brief stop inside it keeps the counter and the gush. Require no gush once it runs out or while derailed. Hold the wheel angle fixed in one emission test to rule out wheel beats.

- [ ] **Step 2:** `node --test tests/train-parts.test.mjs`: the new cases fail. In `Train.update`, just before `stepMachine`, if `this._hand !== undefined` and (`this._hand !== this.auto` or `this._way !== this.dir`), assign `this.machine = dropStored(this.machine, this.engine, this.throttle)`. Then `this._hand = this.auto; this._way = this.dir`. Import `dropStored`. Task 2 already passed speed. Leave `_drive`, re-railing and the counter alone.
- [ ] **Step 3: Exhaust.** In `_puff` after `safety` and before `fwd`, give each new type its own branch ending in return. Call `this.smoke.emit` directly (`one` is declared later). Read `this.machine?.draught ?? 0`. Use the vehicle’s forward direction for plume as below in the existing code, and for gush the difference of two `u.model.localToWorld` points a metre apart across the model. Give each outlet a fractional accumulator in `e.idle`, adding dt times its rate and emitting while at least one is due, subtracting one each time. Keep a separate alternating sign on each gush outlet. Use exactly `this.drains > 0 && !this.derailed`; no extra speed or throttle test. Name all six types above `_puff`. Preserve the old branches and random calls.
- [ ] **Step 4:** `npm run test:all` and `PORT=8124 tools/baseline.sh check`: all tests and 21 items PASS. The frozen shots do not prove smoke: it is attached after warp (`src/main.js:609–612`). Task 9 checks the real pack in the page and in stills.
- [ ] **Step 5:** Update the documents. Commit `Stored pull is dropped when the reverser moves or the train changes hands; exhaust types plume (a steady stream by the draught) and gush (a low cloud at starting)`.

**Acceptance:** step 4, including both handovers, the stop, reverse and emission counts.

**Reviewer, look hardest at:** the first frame (nothing dropped), the incoming regulator, and that steam, diesel, wisp and safety still run the very same lines.

---

### Task 5: A jackshaft: a wheelset that carries no rail wheels

**Kind:** medium. **No change to `src/train.js`:** a jackshaft is spun like any wheelset, at its coupled wheels' rate because it has their `radiusM`, and `moveRod` moves its rods as any coupling rod.

**Files:**
- Modify: `generators/pack.mjs`, `tests/pack.test.mjs`, `tests/train-parts.test.mjs`, `generators/INSTRUCTIONS.md` ("kind: train": the wheelset line; "Wheels and rods": a paragraph), `AGENTS.md` (Asset packs)

**Interfaces (produced):** `export function checkWheelsets(scene, meta)` in `generators/pack.mjs`: the wheel loop that is now inside `save`, moved out unchanged for a rail wheelset, plus the jackshaft rules pinned in "Decisions"; `save` calls it. `checkTrucks` leaves jackshafts out as pinned. `save` writes `schemaVersion` `1.3.0` for a train with a jackshaft or a moving part `by: "steam"` (`src/train.js` accepts any `1.x`).

The contract paragraph, to add under "Wheels and rods" (and `moveRod` is not changed, so the section and the function still agree exactly; say that in the commit body):

> **A jackshaft** is a shaft with cranks and no rail wheels, driven by gears and coupled to the driving wheels by rods. List it among the wheelsets with `"jackshaft": true` and `"axleYM"`, the height of its shaft: `{ "node": "wheelset_3", "zM": 5.9, "radiusM": 0.99, "jackshaft": true, "axleYM": 0.99 }`. Its `radiusM` is the radius of the rail wheels it is coupled to, so that the engine turns it exactly as it turns them (the engine sets `rotation.x = distance / radiusM` for it too). It needs schema 1.3.0, as does a part moved by `steam`. Its node stands at `[0, axleYM, zM]`; nothing of it comes below Y = 0.1 at any angle and it touches no rail. It is in no truck and is not what the vehicle rests on. Its crank pins are part of its mesh, at the same `crankRadiusM` and `phaseRad` as the pins of the wheels it is coupled to; a coupling rod that reaches from it to the wheels is one node, names any one of those wheelsets, and is carried round level by all the pins at once.

- [ ] **Step 1: Write the failing tests.**

  `tests/pack.test.mjs` (import `checkWheelsets` and `checkTrucks` alongside `checkExtras`. Its `model()` at line 9 has empty groups. Build a fresh scene with named root children, a mesh with actual local vertices at X = ±0.665 and ±0.77, Y = −radiusM for the rail tread, and a separate shaft mesh. Update world matrices):

```js
test('a jackshaft stands off the rails and is accepted', …);                      // a rail wheelset r 0.99 and a jackshaft r 0.99, axleYM 0.99, a plain cylinder: checkWheelsets passes
test('a jackshaft that reaches the rails is refused', …);                         // a vertex at Y 0.05
test('a shaft clear as built but too low a quarter turn later is refused', …);   // at axleYM 0.99 a vertex 0.91 m ahead of the axis
test('the flag must be boolean, the shaft nonempty and its radius finite and positive', …);
test('a jackshaft whose radiusM is no rail wheel\'s is refused', …);
test('a jackshaft without axleYM, or with one that is not a number, is refused', …);
test('a rail wheelset is checked as it always was', …);                           // contacts missing at 0.665: refused; wrong node position: refused
test('a jackshaft ahead of what the vehicle rests on is not an unassigned axle', …);   // checkTrucks passes; the same wheelset without the flag throws 'Unassigned axle'
test('a jackshaft may not be in a truck, nor be an end of restsOnZM', …);
```

  `tests/train-parts.test.mjs` (make a new model with named wheel, shaft and rod nodes, since lines 14–19 have only body and fan): a vehicle with a rail wheelset and a jackshaft of the same `radiusM` and one coupling rod: place on straight track and compare after 3 m (use the actual change in `t.s` if stepping with drag) both nodes have the same `rotation.x`, and the rod's position is its rest plus `R (cos a - cos p0)` in Z and minus `R (sin a - sin p0)` in Y.
- [ ] **Step 2: Run** `npm test`: FAIL on the new cases. Before editing the writer run every pack generator as in step 4. Stop and report any existing difference.
- [ ] **Step 3: Implement.** Extract the rail loop at `generators/pack.mjs:251–261` unchanged. Only literal true takes the exception. Require a boolean flag when given, the pinned positive radius matching a rail axle, a direct unturned unit-scale root child at the specified position and at least one mesh vertex. Transform each vertex through its mesh’s updated world matrix into pack space. Require `axleYM - hypot(y - axleYM, z - zM) >= 0.1` throughout (allow 1e-6 m for rounding). Leave the rail contact test in its present mesh-local coordinates. In `checkTrucks` reject a shaft in any truck’s nodes or at either end of any body or truck support span **before** excluding shafts from all rail axle loops (lines 177–189).

  Put the 1.3.0 check first at `generators/pack.mjs:225–226`. Test jackshaft alone, steam-driven part alone, both together, a plain moving part with neither (1.2.0), and plume or gush alone (the old exhaust rule, 1.1.0). Use one pure version selector called by `save` and tested from `tests/pack.test.mjs`. Document the precedence under Machine parts and Wheels and rods. Keep the older rules intact.
- [ ] **Step 4: Nothing old changed.** Run every `generators/*.mjs` that builds a pack (train-*, stop-*, scene-*, kit-* and plant-* except `plant-parts.mjs`, one process per file, abort on failure) and then `git status --porcelain packs/`: empty. `npm run test:all`.
- [ ] **Step 5:** `PORT=8124 tools/baseline.sh check`: 21 PASS (nothing in `src/` changed; the clean pack diff in step 4 proves byte identity). Update the documents. Commit `A jackshaft: a wheelset marked so carries no rail wheels, stands off the rails and turns with the wheels it is coupled to`.

**Acceptance:** steps 4 and 5.

**Reviewer, look hardest at:** `checkWheelsets` for a rail wheelset against the lines it replaced in `save`, character by character; that no assertion was loosened for a wheelset without the flag.

---

### Task 6: The turbine's voice, planned

**Kind:** harder. Pure voice planning and the default, then the baseline.

**Files:**
- Modify: `src/voices.js`, `tests/voices-drone.test.mjs`, `src/settings.js`, `tests/settings.test.mjs`, `voices/README.md` (the turbine’s voice is synthesised too), `AGENTS.md` (the `src/voices.js` row and the default). `tools/check-voices.mjs:29–35` already prints each planned drone.

**Interfaces (produced):**
- A drive's `levels(m, level, shares, variant)`, with `m = { revs, draught, steam, thrust }`: each state a finite number clamped to 0..1 (missing or not a number: 0), `thrust` as today. `droneNow(plan, machine)` builds `m` from the whole machine; pass the resolved variant definition as the last argument of `levels`. For a null machine retain the computed finite frequencies and set each gain and RMS to 0. For an object keep the pinned floors. Its signature and the trolley's results do not change.
- `DRONES.turbine` as pinned (`label`, `beats: false`, `default: 'whine'`, `variants` each `{ figures: [five], clank }`, `layers`, `levels`). `dronePlan` adds `clank` (the variant's, 0 when a variant has none) to the plan.
- `export function rodClank(speed)` as pinned.
- `voiceLine` for Spindle: `Voice: steam turbine and fans, synthesised ("whine"); measured from no machine`.

- [ ] **Step 1: Write the failing tests** (`const spindle = { ...ROSTER['train-loco-turbine'], id: 'train-loco-turbine' }`, `turbineFull = { revs: 1, steam: 1, draught: 1 }`, `turbineRest = { revs: 0, steam: 0, draught: 0.15 }`): The trolley already has a `full` at line 15. In `tests/settings.test.mjs` import `DRONES` alongside `droneVariant` and get `DEFAULTS` from `await visit('', {}).settings`. For every `[drive, d]` in `Object.entries(DRONES)` require `DEFAULTS['voice' + drive[0].toUpperCase() + drive.slice(1)] === d.default`. This catches a forgotten default as soon as the drive is added.

```js
test('the trolley\'s voice is to the last digit what it was', …);
    // Before editing, copy the old prop levels arithmetic (src/voices.js:403–408 at 55a74d3) locally.
    // Use the fixture FIGURES, SOFT, HARD, PROPELLER and through, the frozen idle 0.25,
    // old thrust and old gain arithmetic (lines 455–464), independent of the new levels and droneNow.
    // For each variant at revs 0, 0.1, 0.25, 0.5, 0.8, 1 deep-compare hz, gain and rms for all layers.
test('with everything at 1 every turbine variant is half as loud as a plain exhaust beat', …);   // hypot of the five rms near 0.5 * plainRms(0, 0)
test('the tones are where the machine puts them', () => {
  const [whine, blades, roar, hum, rush] = droneNow(dronePlan(spindle), turbineFull);
  near(whine.hz, 1400); near(blades.hz, 3100); near(roar.hz, 800); near(hum.hz, 90); near(rush.hz, 3000);
  const [w0, b0, r0, h0, s0] = droneNow(dronePlan(spindle), turbineRest);
  assert.equal(w0.gain, 0); assert.equal(b0.gain, 0); near(r0.hz, 417.5); near(h0.hz, 60.25);
  assert.ok(h0.gain > 0 && s0.gain > 0 && r0.gain > 0);        // at a stand it hums and breathes
});
test('the whine follows road speed and the roar the regulator', () => {
  const p = dronePlan(spindle), at = m => droneNow(p, { ...turbineRest, ...m });
  near(at({ revs: 0.5 })[0].hz, 700); assert.equal(at({ revs: 0.5 })[2].rms, at({})[2].rms);           // speed alone leaves the roar alone
  assert.ok(at({ draught: 1 })[2].rms > 10 * at({})[2].rms); assert.equal(at({ draught: 1 })[0].gain, 0);   // the regulator alone raises no whine
  assert.ok(at({ revs: 0.5, steam: 1 })[0].rms > at({ revs: 0.5 })[0].rms);                              // louder under steam
  assert.ok(at({ steam: 1 })[4].rms > 3 * at({})[4].rms);
});
test('a machine that is missing is silent, and nothing is ever not a number', …);   // null: every gain and rms 0, finite hz; all-zero object: hum and rush positive; states of 2, -1, NaN, undefined: every hz and gain finite and >= 0
test('variants differ in what is loudest', …);                                       // whine: layer 0; rush: layer 2; sing: layer 1
test('the lines of a render', …);                                                    // droneLines(p, turbineFull) has 4 + 3 + 5 lines and includes 1400, 2800, 3100, 6200, 90, 180
test('both turbine noise layers give their planned rms', …); // gain * through(hz, layer.q, p.sampleRate) near rms for each variant, at rest and full
test('the variant that will play', …);                                               // droneVariant('turbine', x): 'rush' kept; 'gone', '', undefined, 'constructor', 'putter' give 'whine'
test('the rod clank is a dull knock at low speed only', () => {
  assert.equal(rodClank(0), null); assert.equal(rodClank(0.2), null); assert.equal(rodClank(9), null); assert.equal(rodClank(40), null);
  assert.deepEqual(rodClank(1), { freq: 700, q: 4, decay: 0.09, gain: 0.25 }); near(rodClank(5.5).gain, 0.125);
  assert.equal(dronePlan(spindle).clank, 1); assert.equal(dronePlan(spindle, 'sing').clank, 0); assert.equal(dronePlan(gadfly).clank, 0);
});
test('the card says it is synthesised', …);
```

- [ ] **Step 2: Run** `npm test`: FAIL. **Step 3: Implement.** Change the propeller levels signature to read revs and thrust from m without changing arithmetic. Add the turbine definition, null handling, clank and tests above. Add `voiceTurbine: 'whine'` to `DEFAULTS` in `src/settings.js` now: `src/ui.js:65–75` makes a selector as soon as a drone exists and `setSetting` ignores an unknown key. Update the comments above `DRONES` and `droneNow` for the whole machine, the floors and the provisional default.
- [ ] **Step 4: Run** `npm run test:all`; `node tools/check-voices.mjs` prints a drone line for Spindle (`turbine/whine`) and `0 problems`. `PORT=8124 tools/baseline.sh check`: 21 PASS. Update the documents.
- [ ] **Step 5: Commit** `The turbine's voice, planned: gear whine and blade tone by road speed, fan roar and hum by the draught, a rush by the steam; three variants; a drone's levels read the whole machine`.

**Acceptance:** step 4; `git diff HEAD^ HEAD -- tests/voices.test.mjs` is empty; the existing tests of `tests/voices-drone.test.mjs` are unedited.

**Reviewer, look hardest at:** the independent copy of the trolley’s old arithmetic; `gain` for the two noise layers at their own `hz` and `q`; `m` built from a machine with no `steam` key.

---

### Task 7: The turbine's voice, played; the choice gets a place of its own; rod clank

**Kind:** harder. `index.html` gets one line; master edits that file, so add nothing else to it.

**Files:**
- Modify: `src/sound.js`, `src/ui.js`, `index.html`, `tools/voice-test.html`, `tests/settings.test.mjs`, `tests/sound-drone.test.mjs`, `scratch/plan2/choices.js` (create, git-ignored), `AGENTS.md` ("Engines": the turbine's voice; the `src/sound.js` row; Known gaps, sound)

- [ ] **Step 1: Write the failing tests.**

  `tests/settings.test.mjs`:

```js
test('?try=turbine:rush is heard for the visit, beside a trolley choice', …);      // '?try=prop:rasp,turbine:rush': both; nothing saved; choosing one clears only its own override; saved choices survive a fresh visit
```

  `tests/sound-drone.test.mjs` (its stand-in audio context; a stand-in Spindle with `machine: { revs, steam, draught }` and one coupling rod on a wheelset of radius 0.99): Keep the existing helpers’ defaults. For full-mix cases set `sound.solo = null`, give Spindle a plume outlet and the Pacific a steam outlet, and advance `train.s` and the actual rod wheel’s angle by signed distance and signed distance / radius every frame. The helpers at lines 57–81 have empty exhausts, solo drone and stationary wheels. Record the arguments of `_burst` as at lines 159–166. Start a little way inside a half-turn, sample once before advancing and cross exactly two boundaries per turn.

```js
test('Spindle\'s drone is three oscillators and two noise streams, built once', …);
test('a live switch of voiceTurbine rebuilds it once and leaks nothing', …);
test('no exhaust beat is ever played for Spindle', …);                            // 600 frames at 3 m/s: require both clanks and rail joints (170 Hz), no other bursts; same run on a Pacific must give exhaust bursts
test('the rods clank twice a turn at low speed, in the mix only', …);              // no solo, 2 m/s for one wheel turn: 2 clank bursts (freq 700); at 12 m/s: none; with solo 'drone': none; variant 'sing': none
test('the trolley and a Pacific never clank', …);
test('no false first clank, after a refit or on slowing down', …); // check reverse twice a turn too, rush half gain, wreck no clank, returning from sing mid-half-turn quiet
```

- [ ] **Step 2: Run** `npm test`: FAIL.
- [ ] **Step 3: Check the setting from Task 6.** Keep its default and invariant. Use `visit` for the mixed URL case, including a fresh visit with the saved settings and no URL override.
- [ ] **Step 4: `index.html` and `src/ui.js`.** In `index.html`, one new line directly above `<h4>Free camera</h4>`: `<div id="voice-choices"></div>`. `src/ui.js` builds the selects and the hint into that element (`panel.querySelector('#voice-choices')`) and no longer looks for an `<h4>` by its text; if the element is missing it warns once and builds nothing. Append the labels and hint before collecting `[data-set]`. Keep `show`, the input handlers and reset (`src/ui.js:75–90`).
- [ ] **Step 5: `src/sound.js`.** (a) Leave `_fit`’s wave construction alone. Lines 262–276 already use `layer.harmonics.length + 1`. (b) Rod clank, in `update`, beside the rail joints: when the voice's drone plan has `clank > 0`, not `solo`, not a wreck, and the lead vehicle has a rod: when `Math.floor(angle / Math.PI)` of that rod's wheelset changes, and `rodClank(speed)` is not null, `this._burst(v.bus, { pitch: v.pitch, freq, q, decay, gain: gain * plan.clank })`. Use `plan = v.drone?.plan` and `u.rods?.[0]?.wheel.angle`. Track the last half-turn on the voice (`v.clank`) for a drone with a clank field and rods, even above the cutoff or muted. Initialise silently on the first sample and after a refit. Only a change from a known half-turn may sound. Use speed magnitude in either direction. (c) Nothing else: the drone's layers are already built and steered from the plan, and `droneNow` already gets `train.machine`.
- [ ] **Step 6: `tools/voice-test.html`.** Import `stepMachine` from `/src/drive.js`. For engines with a drive set `train.machine` to null for the first half second, then to `stepMachine(null, engine, { throttle, derailed: false, speed }, 0)` on each frame. Gate this on the engine’s drive, never on `if (train.machine)` (line 67), or the machine will stay null. The trolley still gets exactly `max(0.25, throttle)` and `max(0.15, throttle)`. Spindle gets clamped absolute road speed over top, steam at throttle and draught at least 0.15. Add `steam` to the summary and update the header. For a driven engine’s mix with rods, look up `manifest.train.rods[0].wheelset` in `manifest.train.wheelsets` by node and use its `radiusM` for the wheel and angle increment and report it as `rodRadiusM` in that mix’s JSON (lines 51–52, 66). Fail clearly on a missing reference. Leave the old radius fallback for other renders. Keep piston and trolley renders unchanged. Record the actual raw peak, including zero, using `d[i] / (peak || 1)` on line 87.
- [ ] **Step 7: Prove the old sound is the old sound.** `npm run test:all`. `PORT=8124 tools/baseline.sh check`: 21 PASS; the four trolley renders are the ones steps 5 and 6 could break.
- [ ] **Step 8: Render and measure the new one** (the pack does not exist yet; the page allows that):

```bash
unset NAME TRY
for v in whine rush sing; do
  SEED=7 TRY=turbine:$v PORT=8124 tools/voice-render.sh train-loco-turbine drone 40.28 1
  node tools/check-drone.mjs scratch/voices/train-loco-turbine-drone-$v.json
done
SEED=7 TRY=turbine:whine NAME=half PORT=8124 tools/voice-render.sh train-loco-turbine drone 20.14 0.5
node tools/check-drone.mjs scratch/voices/train-loco-turbine-drone-whine-half.json
SEED=7 TRY=turbine:whine NAME=stand PORT=8124 tools/voice-render.sh train-loco-turbine drone 0 0
SEED=7 TRY=turbine:nope NAME=nope PORT=8124 tools/voice-render.sh train-loco-turbine drone 40.28 1
base=scratch/voices/train-loco-turbine-drone
uv run tools/same-sound.py "$base-whine.wav" "$base-nope-nope.wav" --json-a "$base-whine.json" --json-b "$base-nope-nope.json"
SIZE=1280,1400 PORT=8124 tools/shot.sh t7-settings 'menu=settings'
SIZE=1280,1400 PORT=8124 tools/shot.sh t7-try 'menu=settings&try=turbine:rush'
```

  Expected: four checks exit 0 (lines at 1,400, 2,800, 3,100 and 90 Hz and their harmonics at full; 700, 1,550 and about 72 Hz at half); the `stand` render's `peak` is above 0 and below the full one's (it hums at a stand) and its first seven `lines` have zero amplitude and the five hum lines positive amplitude (`droneLines` keeps silent harmonics). Both the `nope` and full `whine` JSON files say `variant: 'whine'` and `same-sound.py` passes, allowing the established rounding tolerance. The checker measures only lines at least −20 dB relative to the strongest with no neighbour within 3 Hz. Report the readable count. The summary supplies no `bands`, so the stray-peak scan excludes only planned lines and the low cutoff. If a line fails only because the noise layers bury it (say which, planned and measured), report it and stop: do not loosen `tools/check-drone.mjs`. Report each `peak` beside `scratch/baseline/crane-exhaust.json`'s: reported, not judged.

  Check the actual controls too. Write `scratch/plan2/choices.js` for `PORT=8124 tools/page-eval.sh 'menu=settings&try=prop:rasp,turbine:rush&step=0' scratch/plan2/choices.js`. In the throwaway page find both selects under `#voice-choices` by `data-set`. Assert rasp/rush. Set the propeller to drone, dispatch a bubbling input event, require drone/rush. Choose sing on the turbine the same way, require drone/sing in the DOM and in `train-driver:settings` in local storage. Click `#set-reset` and require putter/whine in both. Return the pairs and throw on a mismatch. The game shots compare the 3D view alone.
- [ ] **Step 9:** `AGENTS.md`; commit `The turbine's voice, played: three variants under Sounds and by ?try=turbine:<variant>; rods clank dully at low speed; the voice choice has its own place in the panel`. The commit body says: measured, not heard.

**Acceptance:** steps 7 and 8.

**Report:** the states of the two shots and the picture files. **The orchestrator must see:** in `t7-settings.page.png`, under "Sounds" and above "Free camera", two choices (the propeller's showing "putter", the turbine's showing "whine") and the hint, the rest of the panel as before; in `t7-try.page.png` the turbine's showing "rush".

**Reviewer, look hardest at:** the diff of `update` for a train with no drone (no line of it may run differently); the clank's half-turn counter when a train reverses or is re-fitted; the trolley's machine in the render page, which the baseline proves.

---

### Task 8: The pack `train-loco-turbine`, generated by Astra

**Kind:** delegated (the orchestrator sends the brief to a Paseo agent on `codex/gpt-6.3-astra`, in this worktree, after Task 7). **Files created:** `generators/train-loco-turbine.mjs`, `packs/train-loco-turbine/manifest.json`, `packs/train-loco-turbine/model.glb`.

**The brief** (send as written):

> Read `generators/INSTRUCTIONS.md` and follow it exactly, including "Wheels and rods" (and its paragraph on a jackshaft), "Machine parts", "Parts that swing on curves" and "Exhaust" (the types `plume` and `gush`).
>
> Build one pack: id `train-loco-turbine`, kind `train`, role `locomotive`, `"service": "passenger"`, display name "Steam turbine locomotive". It is a locomotive and its tender in one pack, as `train-loco-pacific` is: read `generators/train-loco-pacific.mjs` for how an engine, its bogie, its trailing axle and its tender are set out as trucks, and do it the same way.
>
> The crude input: *An experimental steam turbine express locomotive of about 1930, with a condensing tender. No cylinders, no pistons, no valve gear. A long boiler on a leading four-wheel bogie, three coupled driving axles and a trailing axle. Ahead of the driving wheels, low down between the bogie and the first driving axle, a bulging riveted gear case as wide as the frames, with two lagged steam pipes sweeping down into it from the smokebox sides; inside it (not seen) the turbine. Out of each side of the gear case comes a blind jackshaft with a heavy crank and counterweight, and one long coupling rod each side runs level from the jackshaft crank back over the three driving wheels. A fat lagged exhaust trunk runs back along one side of the boiler, over the cab roof's shoulder, to the tender. Split it into engine-side and tender-side sections, with a visible flexible joint and clearance through the swing, nothing rigid bridging the gap. The smokebox front is a round grille with a seven-bladed fan behind it; a short main chimney, and a smaller second chimney behind it. Safety valves on the firebox. A plain cab with side windows. The tender is a tall louvred box on two four-wheel bogies: four round openings in its roof, each with a five-bladed fan lying flat in it, and at its very back a horizontal drum, its axis along the track, half let into the tender's end. Experimental and a little ungainly: workshop grey boiler and tender, black frames and gear case, red buffer beams, brass and copper pipework, oil-stained. No lettering, numbers or logos, no crew.*
>
> It must be an original design. It is a composite of ideas from several real experimental turbine locomotives of 1919 to 1933 and must copy no one of them, and nothing from any game, film or television programme. No streamlined casing, no face.
>
> Requirements beyond the instructions:
> - **Length.** `lengthM` is the whole vehicle, engine and tender together, over the buffers at both ends: between 23.5 and 24.5 m. The engine is about 14 m of it.
> - **Wheelsets**, eleven entries, ten on the rails and one jackshaft, numbered front to back: two bogie axles (radius about 0.46 m); the jackshaft; three coupled driving axles of radius 0.99 m (6 ft 6 in drivers) about 2.2 m apart; one trailing axle (about 0.6 m); four tender axles in two bogies (about 0.5 m). Every rail wheel's tread must meet the checker: `checkWheelsets` in `generators/pack.mjs` wants each rail wheelset to touch the rail at X = ±0.665 and ±0.77 at the bottom of its tread, and nothing below rail-top but flanges of at most 0.03 m. Redistribute the wheelbase to fit. The Pacific’s rear bogie axle at Z 7.44 would be only 0.4 m from a shaft 2.2 m ahead of its first driver at 4.84 (`generators/train-loco-pacific.mjs:24–26`).
> - **The jackshaft** is a wheelset marked `"jackshaft": true` with `"radiusM": 0.99` (the driving wheels' radius: it turns with them) and `"axleYM": 0.99` (level with the driving axles, so the rod is level), about 2.2 m ahead of the first driving axle. It has no rail wheels: a shaft across the frames with a crank web, crank pin and counterweight outside the gear case on each side. Nothing of it below Y = 0.1 at any angle. It is in no truck and `restsOnZM` is the first and last driving axles.
> - **Rods**, two, `"animation": "rods"`: one `coupling` rod each side, one node each, reaching from the jackshaft's crank pin over the three driving wheels' pins; `crankRadiusM` 0.33; `phaseRad` 0 on one side and π/2 on the other; the crank pins on the jackshaft and on all three driving wheels are part of their meshes at that radius and phase. Each rod names the first driving wheelset, `wheelset_4`. No connecting rods, no crossheads, no cylinders.
> - **Machine parts**, all `"kind": "spin"`, `"by": "draught"`, each node's origin on its own shaft: `fan_1` to `fan_4` (the tender's roof fans: `"axis": "y"`, `"perMin": 300`, five blades each), `drum` (the drum at the tender's rear: `"axis": "z"`, `"perMin": 40`; give it bold lengthwise ribs or a row of hatches so that its turning shows), `smokebox_fan` (`"axis": "z"`, `"perMin": 420`, seven blades, seen through the grille; the grille is still and in front of it). The four fans and the drum are listed among the tender truck's nodes, so they swing with it. Each fan's opening, and the grille, are still parts that do not cross the circle the blades sweep.
> - **Exhausts**, three: `plume` at the centre of the main chimney's top; `gush` low on the gear case's centre line at about Y = 0.9, at the gear case's front; `safety` at the middle of the safety valves. No `steam` entry: this engine never puffs.
> - **Trucks:** the leading bogie; the trailing axle; the tender and its two bogies, as the Pacific's generator does it.
> - **Windows and lamps** use the pack writer's `Glass` and `Lamp glass` finishes, so they light at dark.
> - **Triangles:** the checker allows 15,000 to 80,000 for a train; aim for 45,000 to 70,000 and spend them on the gear case, its rivets and pipes, the jackshaft cranks, the fans and louvres. At most 8 materials. The GLB must be under 10,000,000 bytes. Match the writer’s rounded bounds exactly, including min Y −0.025 m (`generators/pack.mjs:241–250` at 55a74d3).
>
> Reuse `generators/pack.mjs` (and anything in the Pacific's generator that fits, by copying it into yours, not by changing theirs). Do not change the behaviour of any helper, and do not edit `src/`, `tools/`, `assets/`, `tests/` or any other pack. If a check in `pack.mjs` cannot be met by this vehicle, stop and say which and why; do not weaken it.
>
> In the generator check the finished GLB numerically, as the Pacific does at lines 596–647. Identify each actual crank pin centre and corresponding rod eye centre from the mesh geometry, independently of the manifest formulas. With the model placed using `buildPackVehicle`, exercise the real `Train.update` on a straight and through the first R144 corner of `buildTrack(DEFAULT_LAYOUT)` (see `tests/train-parts.test.mjs`). Set the model’s Y rotation to π/2 as the loader does. Sample at least 32 equal steps through a full wheel turn in each case, updating world matrices each time. For both rods check all four pins against their eyes in the rod’s plane (height and along the rail in body coordinates, within 1 mm, allowing the intended offset across the axle). Check shaft and driver angles agree, the tender swings with its five moving nodes, and measure the minimum clearance between the rigid trunk sections through entry, curve and exit. Require positive clearance. Report worst error and minimum gap. Do this without starting a server or opening pictures. Leave the three new files for the orchestrator to commit.
>
> Run `node generators/train-loco-turbine.mjs` twice and confirm the two results are byte for byte the same. Report the numbers the instructions ask for, each wheelset's `zM` and `radiusM`, and every instruction you found ambiguous or had to guess at, so the instruction set can be fixed.

- [ ] **Step 1:** When Astra returns: `node generators/train-loco-turbine.mjs` twice and `sha256sum packs/train-loco-turbine/*` each time: the same.
- [ ] **Step 2: Check the manifest** (text only): `schemaVersion` 1.3.0; `lengthM` 23.5 to 24.5; eleven wheelsets, ten on rails and exactly one with `jackshaft: true`, its `radiusM` equal to the three driving wheelsets'; two rods, both `coupling` on `wheelset_4`, phases 0 and π/2; six `moving` parts as briefed; three exhausts of types `plume`, `gush`, `safety`; no `couples`, no `tyres`. Check the full-turn and curve measurements in both generator runs. `git status --porcelain -uall` shows only the three new files. `npm run test:all` passes.
- [ ] **Step 3: One look.** `PORT=8124 tools/shot.sh t8-first 'loco=train-loco-turbine&n=0&trains=1&crane=off&yard=off&cam=side&time=12&drive=0&step=0'`: check `scratch/shots/t8-first.log` for console errors and the state for `machine` `{ revs: 0, steam: 0, draught: 0.15 }`, `parts` of six numbers. The full visual check is Task 9.
- [ ] **Step 4:** Fix in `generators/INSTRUCTIONS.md` whatever Astra reported as ambiguous. Commit `Spindle, the steam turbine engine: pack train-loco-turbine (generated)`.

**Acceptance:** steps 1 to 3. **The orchestrator must see** in `t8-first.png`: an engine and tender standing on the rails, nothing floating or sunk; a gear case ahead of three big driving wheels with a level rod from a crank on the gear case back over all three; no cylinders; a boxy tender. Check its roof openings in Task 9’s raised views.

**Reviewer, look hardest at:** originality (the spec's anti-goals; no one real engine reproduced); `git diff HEAD -- generators/pack.mjs` unchanged by Astra; the jackshaft's pins at the driving wheels' radius and phase.

---

### Task 9: Spindle in the game: seen, run, documented

**Kind:** harder (judgement). **Files:** `tests/drive.test.mjs` (`SPINDLE_LENGTH`, if `lengthM` is not 24), `AGENTS.md`, create `scratch/plan2/stored.js` (git-ignored); and whichever file a failed check points at (say which in the report).

- [ ] **Step 1: Looks.** Use `n=0` to inspect the whole engine without the four coaches (`src/fleet.js:45`, `src/cameras.js:206–210`). `drive=0` selects manual with the regulator shut. Give smoke and parts a fixed positive step. Inspect each `.log` for console errors and require the `.done` and both pictures. `tools/shot.sh` can print `NO FRAME SAVED` without failing. The state has `machine`, `parts`, `gear`, `s` at top level, `kmh`, `express`, `derailed` under `trains[0]` and no console-error field (`src/main.js:667`).

```bash
Q='loco=train-loco-turbine&n=0&trains=1&crane=off&yard=off&time=12&step=0.05'
S="$Q&drive=0"
PORT=8124 tools/shot.sh spin-a "$S&cam=side&frames=20";              PORT=8124 tools/shot.sh spin-b "$S&cam=side&frames=60"
PORT=8124 tools/shot.sh spin-brick-a "$S&cam=side&track=brick&frames=20";  PORT=8124 tools/shot.sh spin-brick-b "$S&cam=side&track=brick&frames=60"
PORT=8124 tools/shot.sh spin-roof-a "$S&cam=side&pan=25,32,0.72&frames=20"
PORT=8124 tools/shot.sh spin-roof-b "$S&cam=side&pan=25,32,0.72&frames=60"
PORT=8124 tools/shot.sh spin-front "$S&cam=front&pan=0,0,0.55&frames=60"
PORT=8124 tools/shot.sh spin-rear "$S&cam=tail&frames=60"
PORT=8124 tools/shot.sh spin-start "$Q&cam=side&drive=1&frames=110"
PORT=8124 tools/shot.sh spin-rods-a "$Q&cam=wheels&drive=1&warp=20&frames=20";  PORT=8124 tools/shot.sh spin-rods-b "$Q&cam=wheels&drive=1&warp=20&frames=30"
PORT=8124 tools/shot.sh spin-run "$Q&cam=chase&drive=1&warp=120&frames=90"
PORT=8124 tools/shot.sh spin-card "$S&card=1"
PORT=8124 tools/shot.sh spin-dusk 'loco=train-loco-turbine&n=0&drive=0&step=0.05&trains=1&crane=off&yard=off&time=20.6&cam=side&frames=60'
```

  Expected in the states: in each standing pair all six `parts` differ between a and b, `speed` is 0 and `machine.draught` is 0.15. In the rods pair compare the shaft, three drivers and both rods by name in `gear` (the truck fans alone also change `gear`). No console error anywhere.

  **The orchestrator must see:** `spin-a`/`spin-b` and the brick pair: the whole engine as described (gear case, jackshaft crank and level rod, no cylinders, exhaust trunk, louvred tender with roof fans and a drum at its rear), standing on the rails in both track looks, a faint grey stream at the chimney, the machine parts in different positions. Use the raised `spin-roof-a`/`spin-roof-b` pair to see the four fans at different angles, `spin-front` for the fan through the grille and `spin-rear` for the ribbed drum and trunk joint. `spin-start`: a low white cloud both sides of the gear case, a stronger grey stream, no round puffs. `spin-rods-a`/`spin-rods-b`: the jackshaft's crank and the three driving wheels' pins all on the rod, in two different positions, nothing hanging still in front of a turning wheel. `spin-run`: a steady grey stream trailing back, no puffs. `spin-card.page.png`: "Spindle", "Drive: steam turbine", 1790 kW, 180 kN, 145 km/h, 168 t, and the voice line `Voice: steam turbine and fans, synthesised ("whine")`. `spin-dusk`: cab windows lit, a white lamp at the head.
- [ ] **Step 2: Drives, on the default line.** Set `SPINDLE_LENGTH` to the pack’s measured `lengthM` if necessary and use the whole loaded length as in Task 3. Each row gives the complete query for `PORT=8124 tools/shot.sh <name> '<query>'` (four coaches by default, 160 t).

| Shot | Query | Expected in the state |
|---|---|---|
| `spin-34s` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&warp=34` | `kmh` 27 to 33 |
| `spin-114s` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&warp=114` | `kmh` 96 to 104, `s` 1,650 to 1,820, `machine.steam` above 0.99, `machine.revs` within 0.02 of `kmh / 145` |
| `spin-fast` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&warp=400` | `derailed` false, `express` true, `kmh` 144, `s` above 10,000 |
| `spin-main` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&points=fastIn:straight&warp=400` | `derailed` false, `express` true (the regulator asks for fast), `points.fastIn` straight, `kmh` 144, `s` above 10,000 |
| `spin-od-main` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&od=1&points=fastIn:straight&warp=200` | `derailed` true, `s` 4,553 to 4,560: the R144 corner |
| `spin-od-fast` | `loco=train-loco-turbine&trains=1&yard=off&crane=off&step=0&drive=1&od=1&warp=240` | `derailed` true, `s` 5,168 to 5,175 (the margin is 1.5 km/h: if it is 6,319 to 6,326 instead, report it, that is not a failure) |
| `spin-auto` | `loco=train-loco-turbine&warp=600&step=0` (no `trains=1`, no `drive`: default traffic, yard and crane on) | `clashes` 0, its `s` above 3,474, `machine.revs` within 0.03 of `kmh / 145`, and `machine.steam` and `machine.draught` within 0.1 of that at steady cruise (pick and report a running `warp`, and verify `game.train.brake === 0`, steady speed and low shown throttle with page-eval on that same query, since the shot omits brake and throttle) |

  **Stored pull on the real engine.** Write `scratch/plan2/stored.js` as the body of an async function (see `tools/alone/yard-couples.js:14–17`). Run `PORT=8124 tools/page-eval.sh 'loco=train-loco-turbine&trains=1&yard=off&crane=off&drive=0&step=0' scratch/plan2/stored.js`. Use `const t = window.game.train`, require Spindle, 160 t behind it and no wreck. Step synchronously, returning snapshots of numbers and throwing on any failed check. Also run `PORT=8124 tools/page-eval.sh 'loco=train-loco-turbine&warp=600&step=0' scratch/plan2/stored.js` (match any change of `warp` in `spin-auto`). For this cruise query branch on `t.auto` at entry and report speed, brake, throttle and a copy of the machine before and after 20 updates of 0.05 s. Pick a cruise with speed change below 0.01 m/s, throttle below 0.05 and no brake. Return here on auto. Only the manual query runs the steps below.

  1. From rest set manual, dir 1, brake 0, throttle 1. Run 200 updates of 0.05 s. Expect positive speed, steam 0.96 to 0.97, revs within 0.02 of `t.speed * 3.6 / 145`.
  2. Set auto true, throttle and brake 0, call `t.update(0)` and require steam 0. Run auto until steam is positive (fail after 200 steps). Take back with auto false, throttle 0 and brake 1, `t.update(0)`, require steam 0 again. Compare against the incoming controls as in Task 4.
  3. Release the brake, run another 200 manual updates at full throttle, require positive speed, shut off and brake fully to exactly 0 within 400 updates. Require positive steam, set dir −1, `t.update(0)`, steam exactly 0. Check speed exactly 0 at each of 100 more updates with the brake still full on.
  4. Keep manual and dir −1, release the brake, open fully. At 2,400 updates of 0.05 s require −6.209 ±0.01 m/s, at 4,200 total −8.222 ±0.01 m/s. No derailment.
  If a window is missed, run `node scratch/plan2/turbine-numbers.mjs`, compare, and report `s`, `kmh` and `machine`; retune only as "Decisions" allows, and never `tipsAt`.
- [ ] **Step 3: Other worlds.**

```bash
WAIT=600 PORT=8124 tools/shot.sh spin-world 'world=1&loco=train-loco-turbine&trains=1&yard=off&drive=1&warp=700&step=0'
WAIT=600 PORT=8124 tools/shot.sh spin-steel 'scene=scene-steelworks&loco=train-loco-turbine&warp=900&step=0'
```

  Expected: `spin-world` (accidents on): `clashes` 0, `derailed` false, `kmh` 144, `s` above `lapM` plus 60. `spin-steel`: `clashes` 0, no console error; report what the first train (now Spindle, on the first named train's round) is doing and its `s`.
- [ ] **Step 4: Sound, with the pack present.** The three variant renders and the half-speed one of Task 7 step 8 again, and `node tools/check-drone.mjs` on each: four passes. `SEED=7 PORT=8124 tools/voice-render.sh train-loco-turbine mix 3 0.7`: require a nonzero raw peak and `rodRadiusM` 0.99 in the JSON, matching the first rod’s wheelset. The mix peak alone cannot establish a clank. Task 7’s counted bursts prove the rate and variant gains.
- [ ] **Step 5: Nothing else changed.** `npm run test:all`; `node tools/check-voices.mjs`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs`; `PORT=8124 tools/baseline.sh check`: 21 PASS; every generator rebuilds its pack byte for byte (`git status --porcelain packs/` empty); `PORT=8124 tools/check-alone.sh` still PASS for the trolley.
- [ ] **Step 6: `AGENTS.md`.** Layout table rows (`src/drive.js`: the turbine law, stored states; `src/voices.js`). Useful URLs: `train-loco-turbine` among the locomotives; `/?loco=train-loco-turbine&drive=1`; `/?loco=train-loco-turbine&try=turbine:rush`. "Engines": the `turbine` drive, `steam`, stored pull, the reverse turbine. Asset packs: `jackshaft`, `plume`, `gush`. Tests list. A Known gaps entry for Spindle, honest: seen in stills only, nothing driven by hand; its voice measured against its plan, not heard, and `whine` the default only until the user chooses; the rod clank's level and tone are invented and unmeasured; its whistle and standing hiss are the plain ones; where a stand-in is used beyond 300 m it animates nothing; whine pitch levels off above its own top speed in overdrive, fans keep following draught; the auto-driver drives it by the piston law, so watched running by itself it starts as briskly as any engine; effort, top speed and tender weight are estimates and the law's shape is rigged for play; as built it stayed on both tested running routes without overdrive; the plume is one grey whatever the fire; the gush comes whenever a piston engine's drain cocks would open; the light-engine performance table was worked out in Node, the close views use `n=0`.
- [ ] **Step 7:** Commit `Spindle runs: seen in both track looks, driven headless, documented`. Report: every state, every picture file (unopened), every number, and plainly that stills are stills and that the sound was measured, not heard.

**Acceptance:** every expectation in steps 1 to 5, the pictures confirmed by the orchestrator.

**Reviewer, look hardest at:** the stills themselves; the `s` of each wreck against `node tools/route-curves.mjs --express` for fast or `node tools/route-curves.mjs` for main (the game may take station loops, `src/train.js:388–396`); the Known gaps entry for anything claimed that was not done.

---

## Deferred

To plan 3 (the atomic engine):
- The `atomic` row (the piston law with `pile` for the regulator; `pile` a stored state, so `dropStored` already drops it) and `safety` lifting while the pile is hotter than the regulator asks, with what was stored going out through the valves.
- `glows` in a pack, and its check.
- A drone that keeps its exhaust beats, muffled.
- Adding Spindle to the baseline (plan 3's first task, as this plan's first added the trolley), and baseline items with the yard and the crane on if plan 3 touches `src/shunt.js`, `src/yard.js` or re-railing.

To the user, to ask for if wanted:
- A blur disc for fast-turning parts (the trolley's propeller, Spindle's fans).
- A propeller in the trolley's cab view.
- Choosing the default variant of each voice by ear; the level and tone of the rod clank.
- A whistle or hooter of Spindle's own.

To nobody yet: the Doppler shift at a noise layer's band centre (decided against here: left as it is pending listening); machine parts that go on moving on a far-off stand-in; teaching the auto-driver the new laws (a non-goal of the spec); measuring a real turbine or fan for the catalogue.

## Assumptions (override any of them)

1. The user's note on rigging the numbers is read as in the header: character kept, performance let off lightly, every figure labelled published, estimate or rigged. If it meant the opposite (make it properly feeble), lower `TURBINE.weak` and say so.
2. Spindle takes the LMS Turbomotive's published power and engine weight; effort (180 kN), top speed (145 km/h) and tender weight (56 t) are estimates. Keep the LMS reference despite the incomplete set, as the user decided above.
3. `weak` 0.4 and full power from half speed are rigged for play. The result is an engine slower away than the Pacific and quicker above 60 km/h.
4. Reverse effort and power each have their 30% ceiling as pinned. Pull ends at the lesser of top speed and 30 km/h. A step with extreme card figures can overshoot.
5. No `tipsAt`: as built, Spindle stays on the tested running routes without overdrive, light and with four coaches.
6. With the regulator shut at a stand Spindle gives no pull, whatever `steam` remains. Stored states are dropped to the regulator when `auto` or `dir` changes, noticed in `Train.update`, never raised.
7. The turbine's `revs` is road speed over its own top speed, 0.3 s smoothed, and is capped at 1 above that speed in overdrive.
8. Spindle has no `facts` and no `kinId` (it has no cylinders): plain whistle, plain standing hiss, no exhaust beats.
9. The plume is grey (shade 0.6), and the gush is tied to the same "long stand, then 30 m" rule as drain cocks.
10. A jackshaft's `radiusM` is its coupled wheels' radius, with `axleYM` for its height; packs using it, or a machine part moved by `steam`, are `schemaVersion` 1.3.0.
11. The voice: five layers, frequencies and variants as pinned, all invented; `whine` the default provisionally; half the level of a plain exhaust beat with everything at 1; the setting is `voiceTurbine`, `?try=turbine:<variant>`.
12. Rod clank is a dull knock, loudest in `whine`, half in `rush`, absent in `sing`, so the user can hear the voice with and without it; it has no slider.
13. The voice choice moves into a `<div id="voice-choices">` in `index.html` (one line in a file master edits).
14. Fans turn at 300 a minute with five blades, the smokebox fan at 420 with seven, the drum at 40: invented, and chosen so that 60 frames a second does not freeze them.
15. Spindle is a passenger engine that couples; it runs only when asked for with `?loco=`, and is not added to the default traffic, the shed's spare engines or the steelworks' named trains.
16. The baseline grows from 14 to 21 items and stays `yard=off&crane=off`, at noon in Ashby Vale on real track.
17. `src/smoke.js` is not edited; the exhaust types are in `Train._puff`.

## Checked while planning

- The law’s figures including the separate reverse power ceiling and lower speed limit, and whole train lengths, at 1/60 s and 0.05 s, and where it comes off on the compiled default line: `node scratch/plan2/turbine-numbers.mjs` (run in this worktree; the Pacific's figures beside them come from `pistonPull` in the same script).
- The Turbomotive's figures: the museum page's text (2,400 hp at 7,060 rpm, 62 mph, 250 lb/sq in, a four-row reverse turbine on a dog clutch) and the English Wikipedia article's infobox and body, read once on 2026-12-26 (engine weight, drivers, wheel arrangement; no effort for the turbine engine, no top speed, no tender weight).
- `stepMachine`, `machineThrottle`, `handPull`, `droneNow`, `_puff`, `moveRod`, the wheel loop in `save` and `checkTrucks`, as they are at the branch point.

## Not verified while planning

- **Settled:** `window.game.train.update(dt)` is available (`src/main.js:614`, `tools/page-eval.mjs:34–47`, `tools/alone/yard-couples.js:14–17`). Task 9 exercises the real train.
- **Settled:** `_fit` sizes its arrays from each harmonic list (`src/sound.js:262–276`).
- **Open in Chrome:** the checker can measure these frequencies. Only isolated lines within 20 dB of the strongest are compared (`tools/check-drone.mjs:42–70`). How close they come under two noise layers remains for Task 7 step 8. Keep 3 dB.
- **Settled in code:** the tender’s moving nodes swing with its body (`src/train.js:175–181, 192–204, 969–990, 997–1010`). The roof fans add their turn to the yaw, the drum keeps its Z turn. `tests/train-parts.test.mjs:81–101` exercises vertical spin in a truck. Task 8 checks the actual geometry.
- **Open in Chrome:** the Node run gave revs near 1 at 20 s driven and 300 s on auto, and a wreck at 99.15 s, s 2,817.11. At 110 s the side view missed (projected X 1.153), orbit centred it (X 0.495, Y 0.545). Those projections omitted terrain. Task 1 checks all three views.
- **Open in the integrated game:** replaying the 0.05 s speeds through the route and derailment checks with the 114.4 m passenger train gave s 4,557.50 on the main and 5,169.16 on the fast line. Task 9 checks the real law, pack and route together.
- **Settled:** both Node fixtures can be extended. `tests/pack.test.mjs:7–11` needs real tread vertices and a shaft mesh, `tests/train-parts.test.mjs:14–19` needs wheel and rod nodes.
- The tender’s weight, the turbine’s effort and its top speed remain estimates by choice.
- The finished geometry, clearances and budget remain for Task 8 (eleven wheelsets, 80,000 triangles, eight materials, under 10,000,000 bytes).

## Risks

- **The restructure of `stepMachine`** (Task 2) runs under every train every frame. Held by a test against a copy of the old body and by the baseline, which now has the trolley under the hand, on auto and derailed.
- **`src/train.js` again** (Task 4): three hunks in a file master may change. Small, separate, and followed by the baseline check.
- **`index.html`** gets one line while master edits it: a merge conflict there is trivial but possible.
- **Measuring tones under noise** (Task 7): the turbine has two noise layers to the trolley's one. If the check cannot see a planned line, the task stops and reports; the fix is the plan's figures or a longer window, decided by the orchestrator, not a looser check.
- **Thin margin in one overdrive run** (5,168 m, 1.5 km/h): check that corner in Node and allow the two stated windows in the game.
- **Text-only builders and pictures:** every still is listed for the orchestrator with what it must show; a builder that opens one dies.
- **Astra and the jackshaft:** a new kind of wheelset, first used here. The brief gives its numbers; Task 8 step 2 checks them from the manifest.

## Changed after critique (2026-12-26)

- 1. Orbit keeps the wreck in view. Compare machine fields and copy each variant’s WAV and JSON together.
- 2. Freeze the old constants and arithmetic, normalise throttle and keep the old machine keys.
- 3. Record the LMS decision, separate reverse effort and power, cap pull at the lower limit and check the whole train length. Extend the existing export assertions.
- 4. Replace the temporary pack with Node checks of both handovers, braking, reverse, plume and the existing drain counter.
- 5. Check shaft clearance through a turn, ownership and supports, schema precedence and rebuilds before and after.
- 6. Compare with the old propeller arithmetic, distinguish silence from idle and land the default, invariant and baseline here.
- 7. Exercise moving wheels in the mix, check both selectors, use the actual rod radius and compare fallback renders with the established tolerance.
- 8. Count eleven wheelsets, make room for the shaft and joint, measure rod alignment and clearance on straight and curve.
- 9. Hold the standing engine by hand, inspect it light from several angles and step the real loaded train through handovers, a stop and 210 s in reverse.
