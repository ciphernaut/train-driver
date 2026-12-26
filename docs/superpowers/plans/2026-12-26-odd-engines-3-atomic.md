# Odd Engines 3: The Atomic Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Radium Queen (`train-loco-atomic`) runs. Open the regulator and the brass rods start to rise, with a one-second lag. The pile takes its time, the governor gathers speed, the ports light up and the engine begins to pull. Shut off at speed and it goes on pulling, blowing off through the dome. Nobody else's engine changes.

**Architecture:** Add one row each to `TABLE` and `DRONES`. Keep the piston law, the auto-driver, the old boiler and the existing wheel gear. The train knows when the valves lift even without a smoke pool. The voice and the smoke read the same decision. A pack can give its own materials a machine state to follow.

**Tech Stack:** Plain ES modules, three.js, Web Audio, Node tests, headless Chrome on 8124, Python through `uv`.

**Spec:** [Approved design](../specs/2026-12-25-odd-engines-design.md), especially the shared work, “3. The atomic engine” and “Checking”. Read [plan 2](2026-12-26-odd-engines-2-turbine.md), especially “Deferred”, `AGENTS.md`, `memory/MEMORY.md`, `memory/sound-by-ear.md` and `generators/INSTRUCTIONS.md`.

## Global constraints and order

- One worktree, `odd-engines-3`, from `bbb8b06` plus this revision (the plan's commit). `src/` is identical to `5085520`. Stay at the plan's commit for the first record, never reset to the older revision. No parallel work, branch changes, merges, pushes, publishing or deployment. The orchestrator serves this checkout with `node serve.mjs 8124`. Leave 8123, other processes and the shared GPU alone. One Chrome tool at a time. Leave `.env` alone. Use only git-ignored `scratch/` for temporary work.
- **1 → 2 → 3** (builder A, baseline and driving), **4 → 5** (B, materials and voice plans), **6 → 7** (C, playback and pack integration), **8 → 9** (D, measurement and final checks). GLM or DeepSeek keeps one run of tasks. In 7 the orchestrator gives Astra sole use of the tree for generation, then returns it to C. No builder launches another worker. The old render task is folded into 6. The former tasks 8–10 are now 7–9.
- Each builder keeps `scratch/plan3/<letter>-notes.md` with commands, observations, failed mutations and next step. Write a small failing case first, run it and start coding before reasoning at length. Run **one test file at a time** with `node --test tests/<name>.test.mjs`, red then green, except the explicit whole-suite gates. Keep long logs under scratch. Each test below names the fault it must catch. Reviewers actually introduce that fault locally, see the intended failure and undo just their edit. No weakening old assertions or tolerances.
- Builders **never open pictures or sound files**, even as previews. That ends their session. Run the specified tools, read text, JSON and logs, list files. The orchestrator alone inspects each new still and confirms the stated details before acceptance. For every shot require a fresh `.done`, `.png`, `.page.png` and clean console in `scratch/shots/` (remove stale page captures from consideration). “NO FRAME SAVED” fails even on exit 0. Stills only, motion not watched. Sound measured, never heard.
- Each task finishes with the stated checks, `git diff --check`, stage only its named files, inspect the staged diff, commit locally with the given subject and report the hash. **Every task touching src/ ends with `PORT=8124 tools/baseline.sh check`, all items PASS before commit**, including rework. Count 23 through task 7, 27 thereafter. Never refresh an old reference to cure a failure. No changes to yard, shunting, wreck recovery, track or scenery. A change there would need new pre-change coverage with yard and crane on.
- Original work only. No recordings, borrowed art, film, television or game references. No reactor management, new driving controls, cab interior or crew. Preserve the catalogue, piston arithmetic, gallop, clank and rumble. Update the generator contract and voice documentation with the behaviour they describe. Keep each relevant AGENTS paragraph current, with the integrated account in 9.

## Approach and alternatives

Use the existing drive, pack and voice contracts. Copying the piston formula into another law would let its fade and overdrive drift. Reusing heat for pile or forcing blowing would change pressure recovery and make vent time depend on random starting pressure. A transfer pulse needs separate storage because the clamp destroys the evidence immediately. A global emissive finish would light cold engines sharing the material. A dummy steam outlet would give a chimneyless engine visible wheel puffs. Keep those concerns separate and reuse the existing jet and audio graph.

## Review focus

1. A hot engine changes ends with the brake released. Observe the very first frame and the next few seconds (2–3, 9).
2. A fraction of a step's acceleration just before braking can produce a lone puff. Count complete episodes on both services and check the boiler independently (3, 6, 9).
3. Two locomotives share the same cached GLB. Only one is hot when night falls (4).
4. A catalogue arrives late, is switched off, or the driver changes the drone while the wheels turn. Four beats still reach the bus (5–6).
5. A fast request can run on the main line. Check the actual leg under the train, and keep the old baseline files intact when adding the Queen (8–9).

## Decisions pinned here

### Figures

The 1954 University of Utah X-12 was a proposal for a two-section electric transmission locomotive. Take its figures only. [Atomic Skies, “To Peoria by Atom”](https://atomic-skies.blogspot.com/2012/07/to-peoria-by-atom.html) gives the combined pounds and normal motor output. [Ron Miller, Gizmodo, “The Days of Atomic Locomotives in America”](https://gizmodo.com/the-days-of-atomic-locomotives-in-america-1564623650) gives the tons, length and generator output. Both read 2026-12-26. These are published secondary accounts. I could not verify the original feasibility report.

| Item | Standing | What goes in the game |
|---|---|---|
| 7,000 hp normal, both accounts | Published, converted and rounded | 5,219.9 kW → `powerKW: 5220`. Use the normal output. No special burst rating. |
| 720,000 lb combined, Atomic Skies, consistent with Miller's 360 US tons | Published, converted and rounded | 326.5865 metric tonnes → `weightT: 326.5`, nearest card step. The remembered 360 metric tonnes would be too heavy. |
| 160 ft overall, both accounts | Published for X-12 only | 48.77 m would overhang the 27.6 m table. Rigged for play at **23 m** over buffers per design, all in one vehicle. Table fit is by length. Bridges and viaducts have no weight test. |
| Starting effort | Estimate | `effortKN: 400`, a heavy engine's pull. No verified published starting effort. |
| Service speed | Rigged for play | `topKmh: 150`. No verified maximum. Miller's 60 mph is an acceleration endpoint. Leave room below the R144 tipping speed. |
| Running gear | Model estimates, fixed by our design | 6-8-6, one unit, two outside cylinders, 1,800 mm drivers. 1,435 mm is the game's gauge. No X-12 attribution. |

Keep the published weight. All four figures fit `RANGE` including the steps, it starts readily and the full brake stops it. No new slider, `tipsAt`, pin or special reverse curve. Label all of this in the roster comment. The only rigging is in the figures and the invented effects.

### The runs

I ran `node scratch/plan3/numbers.mjs`, `brake.mjs` and `corners.mjs` here (run each with the same directory prefix). Throwaway probes only. The first two use the real Train, buildTrack, switches, resistance and accident check with stub bodies, no traffic or stop objects. I supplied the lagged regulator only during the existing manual piston integration, leaving the actual regulator in charge of routing. The last uses the exported piston law and resistance on level track. The builders' tests must use the real new drive, never the probes or a copy of the proposed law.

Start as in `main.js`, default layout, front at `start` plus 60 m, cold, stopped, manual, brake off, full regulator, accidents on. Four `train-coach-teak`, each 22 m and 40 t, 160 t behind, train length 113.4 m including gaps. Run at both 1/60 and 0.05 s. Endpoints include rounding and a warp's possible extra step.

| Observation | Measured | Acceptance |
|---|---|---|
| First 20, 60, 100, 140, 150 km/h | 15.75, 32.70, 58.20, 100.70, 115.40 s at 0.05 | 15.5–16, 32.4–33, 57.9–58.6, 100.3–101.1, 115–115.9 s |
| At 30, 60, 120 s | 54.17, 102.18, 152.07 km/h | 53.8–54.6, 101.8–102.6, 151.8–152.4. At 60 s, s = 905–916 m and pile 0.992–0.995 |
| 400 s, fast and held main (`points=fastIn:straight`) | 153.963 km/h, s 15,053–15,055 m | 153.8–154.1, s 15,040–15,070 m. Neither derails. Observe branch and straight respectively at first passage. |
| Same with overdrive, first wreck on each | 89.75–89.79 s, s 2,816–2,818 m | 89.4–90.1 s, s 2,814–2,822. R160 on fast, R144 on main. Check at derailment before recovery. |
| Light, fast, no overdrive | 100 in 42.23–42.25 s, settles at 154.62 | 42–42.6 s, 154.4–154.9 at 400 s, on the rails |
| Shut at 60 s, no brake, observe +5, +10, +20, +24, +40 s | pile 0.774, 0.602, 0.365, 0.299, 0.134. Speed 107.18, 110.67, 114.66, 115.50, 116.35 km/h | within 0.003 and 0.4 km/h respectively. Still pulling. Pile lift for 23.8–24.05 s (23.90–23.93 measured), off at +24. Ordinary pressure first lifts again at +38.2–38.4 s (38.28–38.30 measured separately in `scratch/plan3/late.mjs`), still open at +40. |
| Instead shut and brake fully at 60 s | stopped 33.72–33.75 s later at s 1,404 m | +33.4–34.1 s, s 1,398–1,410, then exactly stationary |

**Card extremes.** All 16 min/max combinations, light, level, cold to full for 120 s, each direction and overdrive setting. Four combinations stay at rest (1 kN, 400 t), the other twelve move. Greatest forward speed 72.20–72.23 m/s ordinary, 75 in overdrive, reverse magnitude 15 both. Greatest excursion above 1.04 times the applicable top, in m/s, ordinary/overdrive, within 0.01 of 0.079/0.158 at 1/60 and 0.555/1.253 at 0.05. A **hot** first 0.05 s step at 1 t, 500 kN, 6,000 kW, 20 km/h gives 89.99/125.99 km/h forward (±0.1). Limit pull, leave the integrator alone. The piston fade starts at top and ends at 104%, unlike Spindle's.

### Contracts across tasks

- `TABLE.atomic` says “atomic steam”, uses `pile`, atomic-only `rods` and shared draught. Stored pile starts empty, rises with time constant 12 s, falls with 20 s. Rods are not stored. They follow the same machineThrottle target as the pile with a 1 s time constant both ways. No steam or revs key needed. Use `pile × pistonPull` both ways while rolling. Regulator shut at rest means no start. Existing full-brake hold still applies. Keep the auto-driver on `_pull`.
- At 5085520 `dropStored` returns the same machine (or null). It reports no amount. Preserve that identity. Add an optional fourth argument `onDrop(state, amount)` for each strictly positive loss. Compare to the incoming shown regulator on transfer as today. For continuous lift compare against the **same pre-drive machineThrottle sample** as stepMachine. Apply the automatic brake guard in 3 after _drive. A transfer pulse is separate from a sustained pile lift. Keep ordinary pressure hysteresis separate. A dropped amount buys `0.5 + 2 × amount` seconds of visible, audible venting even below the threshold. Combine overlapping pulses by later expiry. No new state in old machines.
- No pack glows exist. Use schema 1.4.0 for `pile` or `rods` motion or `glows`. A glow names a direct root child, its state and an sRGB colour. Optional `above` (default 0) starts a linear ramp to full colour at 1. This lets the fins wait without teaching the engine their name. Clone only the affected materials, clear their names on the clones as Sky already expects for independently lit lamps. Optional `halo` is a radius in metres. The Queen’s ports shed a soft teal haze at night. Reuse Sky’s radial texture without changing its dusk arithmetic or drawing on the three fire lamps.
- `DRONES.atomic` keeps beats. Hum and roar use the existing drone graph. No pack-id switches, smoke-driven audio, synthetic catalogue entry or second sound engine. Defer the real roster entry until the pack lands with it in 7, as AGENTS requires. Use small literal fixtures until then.

---

### Task 1: Put Spindle in the proof before changing an engine

**Files:** `tools/baseline.sh`, `AGENTS.md` (Checking).

- [ ] **Step 1.** Check the branch, clean tree and `git diff --exit-code 5085520 -- src tools generators packs tests voices index.html`. Install with `npm install` only if needed. Check `curl -sf -o /dev/null http://127.0.0.1:8124/index.html`. Run `npm run test:all` and `node tools/check-voices.mjs`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs`. All must pass to rule out inherited failures.
- [ ] **Step 2.** Append these two lines to the respective arrays. Keep every existing row, SEED=7, view bounds, state keys, peak and sample tolerances. No change to same-state needed.

```text
turbine-drive|loco=train-loco-turbine&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=12&cam=side&step=0|120
turbine-drone|train-loco-turbine|drone|25|1|turbine:whine
```

- [ ] **Step 3.** Keep any previous scratch record separately. Run `PORT=8124 tools/baseline.sh record` once here. In turbine-drive.done require positive speed and revs, steam and draught above 0.99, six finite parts. The orchestrator sees Spindle on the rails, shaft and tender in frame. Require `whine`, steam 1, nonzero peak and `node tools/check-drone.mjs scratch/baseline/turbine-drone.json` PASS. These catch a fallback locomotive, a cold render or the wrong TRY file.
- [ ] **Step 4.** Change only steam in a scratch copy of the saved JSON. `node tools/same-state.mjs <original> <copy>` must fail on machine (catches omitted stored state). Run `PORT=8124 tools/baseline.sh check` twice unchanged to detect unstable shots or renders. Save a SHA-256 inventory of the original 23 pairs and most.txt outside that directory for 8. Update counts to ten shots and thirteen sounds. Commit `Record Spindle under power and its whine alongside the original 21 items`.

**Acceptance:** 23 PASS twice from unchanged engine code, the new view confirmed.

**Report:** PASS lines, shot paths, machine and parts, peak and tone results.

**Reviewer, look hardest at:** the reference revision, all 21 old rows and whether the engine is really in frame.

---

### Task 2: The pile, the piston law and the pack word that names it

**Files:** `src/drive.js`, `generators/pack.mjs`, `generators/INSTRUCTIONS.md`, `tests/drive.test.mjs`, `tests/pack.test.mjs`, new `tests/atomic.test.mjs`, `AGENTS.md`. Keep the legacy oracle comparisons in drive.test where legacyPull already lives.

- [ ] **Step 1. Tests.** Extend both exact STATES assertions to `['revs','draught','steam','pile','rods']`, DRIVES and MACHINE in drive.test. Change the two formerly invalid `pile` cases in drive and pack to `pilee`, still requiring named rejection. Add a positive pile spin and rods slide through both validators. Check schema for pile alone, rods alone, steam alone, both orders mixed with a jackshaft, ordinary throttle and non-train. These catch stale whitelists, accepting any string, first-item-only scans and a 1.3 return ahead of 1.4.
- [ ] **Step 2. Tests.** In atomic.test use the figures above as literals. A new machine even at full has zero pile. From rest at full get 0.6321 after 12 s and 0.9502 after 36. From 1 to shut or derailed get 0.3679 after 20 s, from 0.8 to 0.2 get 0.4207 after 20 s, within 0.001. Repeat with uneven subdivisions and zero dt. This catches starting hot, a single time constant, choosing rise whenever throttle is nonzero and frame-based decay. Compare fractional losses to 1e-12. Check a drop 0.9 → 0.2 reports one pile loss of 0.7, repeated or upward requests none, NaN drops to zero, null stays null, steam still returns the same object. This kills post-mutation subtraction and accidental raises. From rest the rods reach 0.6321 at 1 s and fall from 1 to 0.3679 in 1 s (±0.001), unchanged at dt zero and across dropStored. No other row gains rods. This rejects sharing pile's lag, snapping to throttle or treating rods as stored.
- [ ] **Step 3. Tests.** Compare handPull against **independent** fixed points and the existing frozen legacy piston oracle. At 400 kN and 160 t trailing, full from rest gives 0.8222 ±0.001 m/s². At 20 m/s half pile gives 0.2682 ±0.001, regulator zero or one. Test both directions and overdrive, bare and loaded, stationary shut and full brake, 100%, 102% and 104% of top (half fade at 102%), missing/nonfinite/negative pile as zero and >1 as full. Kills a second throttle multiplier, turbine reverse or fade, division by engine weight alone and NaN. Sweep all card corners as above using production handPull and stepMachine with the existing drag and speed caps. Require finite nonnegative pull and zero at and above 104% including when the step overshoots. This catches a hidden speed clamp, missing cap in topSpeed or an effort floor. Exercise the worst hot step through real Train in 3.
- [ ] **Step 4.** Run the three files singly and confirm the new failures. Add `MACHINE.pileS = 12`, `pileFallS = 20`, `rodsS = 1`, optional row field `fallSeconds` selected only when target < current. Keep the old exponential update order. Add stored pile targeting throttle, non-stored rods targeting that same input, DRAUGHT, atomicPull and the optional drop callback as pinned. No changes to pistonPull, turbinePull or machineThrottle. Use the existing table-derived STATES for moving. In pickSchemaVersion check **any** pile or rods motion before steam/jackshaft, preserving older version selection. Document both new names, schema precedence and lag rules in Machine parts. The existing STATES whitelist feeds takeMoving/checkMoving and pack validation. The loader already reads arbitrary machine keys, so no new motion code is needed.
- [ ] **Step 5.** Rerun the files and `tests/train-parts.test.mjs` separately. Regenerate existing authored train packs with their own scripts (only tracked generators with corresponding train manifests), require `git diff --exit-code -- packs` to catch serializer drift. Update AGENTS. `PORT=8124 tools/baseline.sh check`. Commit `Raise and cool the pile at different rates and let it pull by the piston law`.

**Acceptance:** the windows and all old checks hold, 23 PASS. No engine listed without its pack.

**Report:** lag samples, extreme runs, versions and pack diff.

**Reviewer, look hardest at:** raw throttle versus stored pull and the start of the piston fade.

---

### Task 3: Show the driver where the stored steam went

**Files:** `src/drive.js`, `src/train.js`, `tests/atomic.test.mjs`, `generators/INSTRUCTIONS.md` (Exhaust), `AGENTS.md`.

- [ ] **Step 1. Tests.** Build a real Train as in the turbine fixture of train-parts.test using the measured lengths, loads and default start. Check the four-coach and light windows above at both steps, including the actual switch and first wreck, the unbraked shutoff and the separate braking run. Set `sw.mode` before placing. Check the hot extreme first step on an already manual train. These kill swapping the feed after integration, multiplying by throttle again, a wrong weight, a fake top cap and checking express instead of which way the train went.
- [ ] **Step 2. Tests.** Put a safety outlet and a wisp at distinct positions. Record actual smoke.emit calls, distinguishing the high jet by position and vertical speed. With pressure low at dt zero test pile 0.3 and 0.3001 against zero (strict boundary), then at positive dt count 15–17 safety jets over a full second of lift, none once shut, wisp continuing. Test the 60 s shutoff both with and without smoke attached. Keep heat and pressure active and verify ordinary lift independently with cold pile and pressure 1. Require the second pressure-only lift at +38.2–38.4 s with pileLift false. This catches changing `>` to `>=`, using the smoke pool as the timer, permanent lift, losing ordinary pressure and doubling the outlet.
- [ ] **Step 3. Tests.** Prime auto before setting pile. At half top with shown throttle zero, pile 0.6 and low pressure, expect no pile lift. At 0.9 expect lift only with brake zero before and after _drive. Reproduce the trace below, require no jet or roar request even for one frame. Include steady braking through a hot approach and renewed lift after release. In manual with the same excess require immediate lift even braking and immediate cutoff at equality. Compare _pull and 5 s auto speed with a cold and a hot equal-figure piston control. These catch reading the desk, stale brake, a manual hold or lagged auto traction.
- [ ] **Step 3a. Tests.** Run a synthetic auto sequence with one pre-drive excess sample whose outgoing brake is positive (no opening), then a genuine opening on two brake-free samples followed by an early loss of excess. Require one full second from opening before closing, within one dt. Repeat at 0.05, 1/60 and uneven steps, plus paused frames. A 2 s continuous excess ending at equality must close immediately then. Separately, apply brake 0.2 s after a genuine opening. Close at 1 s and stay closed while braking. This catches a missing minimum, frame counts and restarting the timer on every step. Check a handover and wreck clear auto timing. Move a real 0.6 m slide on a train cruising at half top with shown throttle zero, starting rods at zero. After 1 s at that target expect 0.190 m ±0.002. A single 0.05 s full demand moves it at most 0.030 m. Use a controlled constant-speed fixture. Catches a direct desk binding and accidental use of pile.
- [ ] **Step 3b. Tests.** Add the four 3,000 s runs below to atomic.test. Report source-specific windows and consecutive runs, including the endpoint convention. This catches flicker hidden by a good mean, a quiet single cruise sample hiding repeated lifts, altered old pressure or dimming the whole pile to silence a jet.
- [ ] **Step 4. Tests.** Prime _hand and _way by updating, heat for 36 s against full brake at a stand. Shut and reverse **in the same frame**, release brake, step once then 5 s. Exact unchanged s, speed zero, pile zero, real jet and finite vent, then silence with low pressure. Open in reverse and require negative speed. Separately stop from 60 s full, hold 10 s and verify no creep, including a descending slope fixture at full brake. Exercise both changes of hands at speed with incoming zero, and partial 0.65 → 0.5 and 0.2 → 0.5 at dt zero. Require 0.8 s of vent for the former ± one step and none for the latter. Check another loss during vent extends only to the later expiry. Confirm no spontaneous vent on first update or turbine transfer. These kill late drop, a brake masking a backwards kick, threshold-only vent, repeated triggering, and a frozen reverser. Also test a hot stationary train shut with brake released and no direction change (kills depending on drop for the no-start guard).
- [ ] **Step 5.** Run atomic.test red. In update age `ventS` by simulation dt to zero before accepting new losses. On the existing hand/way edge, keep the raw incoming drop and take only a pile loss. Capture machineThrottle and brake before _drive, step the machine as today and use the named policy below with the new brake before any emissions. Expose `train.pileLift` separately. Define `train.safetyOpen` as ordinary blowing OR live pile lift OR positive ventS. Keep blowing as the old pressure latch alone. Suppress the two extra sources on wreck, clear the pulse there without editing recovery. Use safetyOpen in _puff only where blowing was read. Preserve the original 16/s jet, drains and wisp. No changes in smoke.js. Document the independent sources.
- [ ] **Step 6.** Run atomic, train-parts and drive tests individually. Require the traffic table below. `PORT=8124 tools/baseline.sh check`. Commit `Vent dropped pile steam and lift the valves while the pile outruns the regulator`.

#### Why the valves flickered and how to time them

At 128.35 s in light service the shown throttle went from 1 to 0.234 on the last fraction of acceleration up to the falling curve limit. The brake was still off. With pile 0.829 the effective target fell to 0.358. In that very update _drive put the brake at 0.400. All 18 isolated light frames and all 21 isolated passenger frames were this transition **into** braking. The original pre-drive test also kept the first passenger lift one frame too long. Do not alter the speed controller or how it feeds the machine.

Keep the decision in `src/drive.js` under `AUTO_PILE_MODE = 'b'`. A single change there selects the pile target and opening rule. Use a pure `atomicSafety(previous, sample, dt, mode = AUTO_PILE_MODE)` returning `{open, remainingS}`. The sample holds stepped pile, the target used by the pile row, auto, both brake readings and derailed. Store timing on Train, outside machine. Leave the shared machineThrottle result intact. Choices (a) raw excess on auto too (25.45/28.82% in these runs), (b) ordinary target with brake guard, (c) auto pile target speed/top throughout, including braking (loses the hot glow). Select (b) for release and test it against the full windows. Check the two alternate policies with a single braking sample at half top, shown zero, pile 0.9. Expect (a) target zero and excess allowed, (b) target zero and new opening blocked, (c) target 0.5 and an excess against that target. This catches a cosmetic selector. For (c) supply the speed share independently to the pile row and comparison. Never change machineThrottle globally or change the rods' feed for (c).

Manual excess is strictly `pile > target + 0.3` at every step. On auto admit a new lift only on that excess with **both** incoming and outgoing brake zero. No delayed onset. Once admitted let that release complete at least 1 s of simulation time, then keep it only while eligible. Count the opening step once, never restart the minimum while open, allow floating-point epsilon at expiry. This is a minimum on a real opening, never stretch a rejected transition frame into a one-second roar. If a brake arrives inside the first second, finish only that minimum, admit no new lift under braking. No such extension was needed in the measured runs. Leaving auto or wrecking cancels its timer. Zero dt ages nothing. Keep the manual rule, transfer pulses and ordinary boiler independent.

#### Auto acceptance windows for Tasks 3 and 9

I reran `node scratch/plan3/valves.mjs` with the reviewer's scratch copy of the drive row, real Train.update and runWorld, observing the policy around each update. `flicker.mjs` traces the two brake samples. Builders use production imports only. Use `sceneLayout('default')`, planFleet with trains=2, default start, second train and yard intact, 3,000 s at 0.05 s, seeded as runWorld does. Change only the first service between passenger and light. **Both keep the four teak coaches**, unlike the light-engine speed test. Compare with the unmodified first train Ashby Belle (`train-loco-pacific`) on both services. Before the pack exists use a Pacific stand-in changed to the 23 m fixture and literal Queen figures in the first hand callback, call t._measure(), clear machine and prime at dt zero. After 7 use the actual pack and roster from the start. Sample after each of 60,000 positive updates, e.g. use hand to read the previous step and retain the train for the final sample. No changes to run-world needed.

Count contiguous true frames of pileLift, blowing and their union separately. Divide active frames by 60,000. No transfers here. Count an open last interval to the cutoff for totals, report separately from completed lengths. Every completed automatic pile lift must last at least 1 s. All runs require zero clashes and derailments, 8 Ashby Vale and 7 Thornfield passenger calls, neither on light.

| Queen | Pile time and share | Starts | Shortest and longest completed lift | Peak pile | Median cruising pile |
|---|---|---|---|---|---|
| Passenger | 68.8 s, 2.28–2.31% | 8 | 8.20–8.30 s and 11.20–11.30 s | 0.979–0.981 | 0.337–0.341 |
| Light | 28.4 s, 0.93–0.96% | 2 | both 14.15–14.25 s | 0.992–0.995 | 0.267–0.272 |

The last passenger lift starts at 2,991.95 s with 8.05 s observed (accept 8.00–8.10). Continuing to 3,010 s in `tail.mjs` confirmed 8.25 s total. Keep that extra time out of the shares. The two light lifts start near 755.10 and 2,231.00 s after brake release, ±0.1 s. Accept those longer lifts. Cruise means pre-step speed >0.25 m/s, throttle and brake both zero. Take the upper median of the ensuing pile samples. Port emissive intensity therefore peaks near 98% and 99%, typically 34% and 27% cruising. Pile exceeds the fins' 0.6 threshold for about 1,204 and 1,221 s. Check actual brightness in the stills.

| Ordinary boiler only | Passenger share, count | Light share, count |
|---|---|---|
| Queen | 4.84–4.88%, 36 | 3.35–3.40%, 25 |
| Ashby Belle control | 4.84–4.88%, 36 | 3.49–3.53%, 26 |

Ordinary lifts are 4.00–4.10 s each. The Queen's 145.80 and 101.25 s are typical here, against 145.80 and 105.30 s on the Belle. Check the Queen's union too (7.13–7.18%, 44 starts passenger and 4.30–4.35%, 27 light). Measure the union directly to catch missing or doubled triggers.

**Acceptance:** all driving and safety windows, stationary reversal with brake off, 23 PASS.

**Report:** times, legs, s, peak speed, pulse durations, jet counts, first reversing frame and both services' pile and boiler statistics against the Belle.

**Reviewer, look hardest at:** the decision surviving a warp without a smoke pool and old boiler pressure never seeing pile lift as its own latch.

---

### Task 4: Let a pack light its own ports and fins

**Files:** `src/drive.js` (shared validation), new `src/glows.js` (model checks), `src/train.js`, `src/sky.js`, `generators/pack.mjs`, `generators/INSTRUCTIONS.md`, `tests/pack.test.mjs`, `tests/train-parts.test.mjs`, `AGENTS.md`.

- [ ] **Step 1. Before editing**, take `PORT=8124 tools/shot.sh spindle-dusk-before 'loco=train-loco-turbine&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=20.6&cam=side&step=0'`. The baseline pictures are all at noon. Keep this extra pair outside the baseline. The orchestrator must see the same Spindle in profile, with unchanged lamps, glass and surroundings at dusk, in both frames.
- [ ] **Step 2. Pack tests.** Supply a real mesh under a named group. Accept an omitted halo and `"halo":0.9`. Reject zero, negative, nonfinite, null, boolean and string radii (catches coercion or treating zero as absent). Accept a valid list including a node that also moves, empty or absent lists. Reject null/non-list, bad entry, missing or duplicate name, nested-only or empty target, non-emissive material without an emissive property, bad state, colour outside `#rrggbb`, above outside [0,1) or nonfinite. Require offending names/indices. Check 1.4 for glows alone, empty but present, mixed with steam or jackshaft. Each invalid fixture changes one field only to catch a missing check or a version inferred from motion alone.
- [ ] **Step 3. Train tests.** Clone a shared-material model twice with an unlisted mesh, a multi-material port, fins, ordinary Glass and Lamp glass. Advance real trains at different pile levels. Require original and neighbour unchanged, port intensity 0/0.5/1, fins dark at 0.6, half at 0.8 and full at 1, correct hex values, return to dark on cooling. Test throttle and absent state too. Call `Sky.prototype.collect` with a minimal receiver (`glowing: []`, a throwing _fire for a glow-only Molten fixture) before and after warming. Ordinary cab and lamp collected, no glow clone in the list or fire. A faulty entry must warn and leave a valid sibling working. Kills shared-material leakage, dropped array members, cumulative colour multiplication, missing threshold and Sky reclaiming a clone.
- [ ] **Step 4. Halo tests.** Call `Sky.prototype.trainLamps` on those vehicles with a small receiver supplying dark, headLook, tailLook and a fireLook SpriteMaterial with a test texture. Inspect the model subtree, excluding the train’s end lamps. A hot unmarked mesh must have no sprite. Give one glow two meshes, one with two materials. After repeated frames require one sprite per mesh, centred on each, diameter 1.8 m, teal, using the fire map. This catches a default halo, one per group or finish, repeated allocation and radius taken as diameter.
  - At full dark drive pile through 0, 0.5, 1 and back to 0. Require opacity 0, 0.5, 1, 0. Check a second cold train at the same time. At full pile go from dark through dark = 0.4 to noon, require 1, 0.4, 0 with face intensity still 1. For a test halo above 0.6 require 0.5 at pile 0.8 in full dark. Use float tolerance. These catch a stuck sprite, shared opacity, skipped daylight updates and raw pile bypassing the ramp.
  - Hide the full model, then remove its vehicle from the scene and call trainLamps with the remaining train. Require no visible halo from the hidden model and no detached sprite in the scene after removal. Check Sky’s fire list, fire material and lamp count unchanged. This catches a scene-level sprite, a lingering fire registration or borrowing the common flickering material.
- [ ] **Step 5.** Run both files red. Add `takeGlows(list)` like takeMoving returning valid specs and named problems, using STATES plus throttle. Define `glowTarget(model, spec)` returning the validated mesh list or a named problem. Share the model-target checks between pack and loader (a small exported helper in `src/glows.js`, no three.js import in drive.js). Validate direct child and descendants with emissive materials before changing any. Strict checkExtras, tolerant loader. A glow leaves the target’s transform alone, so can coexist with motion. Use `material.clone()` per target and vehicle, clear clone.name, set emissive once, set emissiveIntensity each update beside moving to the clamped ramp. Keep that same ramp value as `level` beside the spec and meshes in each vehicle’s `userData.glows`. In generators/INSTRUCTIONS.md document the fields, colour, ownership, version precedence and optional finite positive `halo` radius in metres, one halo per mesh, absent by default. Include the port and fin examples from 7.
- [ ] **Step 6.** In Sky.trainLamps, before any daylight early return, visit only entries with a halo. On first use clone `this.fireLook` once per vehicle entry, sharing only its soft radial map. Set the entry colour. As in `_fire`, attach a non-pickable THREE.Sprite at each mesh’s local bounding-sphere centre. Set width and height to twice the radius, keep depth testing and additive blending with depth writes off. Every frame set the private material’s opacity to `level * this.dark` and hide zero-strength sprites. Sky.update already takes darkness from `daylight(hour).dark` just before trainLamps in main.js. Leave the face emission independent of the clock.

  No new lights. Calling `_fire` would put the ports in contention for the three real fire lamps. Leave collect, _fire, _lamps, fireLook and the existing train lamps alone. Keep sprites with the full model only, out of Sky’s lists and the far cache. They leave with the train and disappear when the stand-in takes over beyond 300 m.
- [ ] **Step 7.** Run both files green and repeat the byte check of 2. Repeat step 1 as `spindle-dusk-after` with the identical query. Require `cmp scratch/shots/spindle-dusk-{before,after}.png` and `node tools/same-state.mjs scratch/shots/spindle-dusk-{before,after}.done` to pass. This catches any shift in the old dusk view or train state. `PORT=8124 tools/baseline.sh check`. Commit `Give train packs machine-lit materials independent of dusk and other engines`.

**Acceptance:** independent glow ramps, optional halos following darkness and leaving with the train, identical Spindle dusk PNG, no pack diff, 23 PASS.

**Report:** materials collected, ramp and opacity samples, dusk comparison and warnings.

**Reviewer, look hardest at:** scene.clone(true) still shares materials and Sky also tests Molten outside its main loop.

---

### Task 5: Plan the two notes, the roar and the muffled beats

**Files:** `src/voices.js`, `src/settings.js`, `voices/README.md`, `tests/voices-drone.test.mjs`, `tests/settings.test.mjs`, `AGENTS.md`.

**Voice figures** (all invented for play, relative to the existing dronePlan level of half plainRms). Label “pile hum”, `beats: true`, default `pulse`. Two tone layers with harmonics `[1, 0.5, 0.3, 0.2]` each, then one bandpass noise layer at 1,200 Hz, Q 0.65 for the valves. No extra rod knock. Set the variants' figures as follows. Keep frequencies constant as the pile swells so the throb stays steady. Require the same nominal pitch at idle and full. The smallest separation is 3 Hz because check-drone discards closer neighbours.

| Choice | Hz | Relative figures for the two tones and roar |
|---|---|---|
| pulse | 55, 58 | 1, 0.85, 1.6 |
| low | 43, 47 | 1, 0.65, 1.6 |
| bell | 68, 73 | 0.75, 1, 1.6 |

Above 150 Hz pulse has 165/174 and 220/232 Hz, low 172/188, bell 204/219 and 272/292. The weakest partial is 0.65 × 0.2 = 0.13 of the strongest in low, above the checker's −20 dB cutoff. Even the closest fundamentals are 3 Hz apart. These are distinct upper partials for small speakers, with audibility still for the user to judge.

- [ ] **Step 1. Tests.** For each choice assert all eight actual Hz (first through fourth multiples of each pinned fundamental), relative partial amplitudes 1/0.5/0.3/0.2 and the listed lines above 150 Hz, high/low line amplitude ratio within 1%, positive floor at zero pile, full/idle tone gain ratio 5, midpoint 60% of full. Change only pile with revs and draught fixed, then change everything except pile. Noise is zero shut, positive open even at zero pile, unchanged across pile values. Missing machine silences all, NaN maps to cold and excess clamps. These kill a missing upper register, a missing state, a speed-driven tone, inaudible second oscillator, reversed variant and a roar that dies just when the pile is dumped. Keep existing exact turbine and trolley tests.
- [ ] **Step 2. Tests.** Use the actual 3205 JSON and a literal 1,800 mm two-cylinder engine. Require nearest exhaust, unmodified fitted 168 Hz, four beats per turn, one unit. Pair with the identical engine without drive. For measured and empty catalogues compare actual first and ordinary bursts at low and high rates at matching work. Each frequency is 0.8 times control, gain 0.35, same attack, duration and Q, nonzero work and same count. Thus the single measured band plays at 134.4 Hz. Assert original entry unchanged. Catches a gain-only “muffle”, scaling before normalization, forgetting the plain early return or retuning shared data.
- [ ] **Step 3. Tests.** With only the empty store expect pulse. Visit with saved low and `?try=atomic:bell,prop:rasp`, then choose pulse, reload, check literal stored key `voiceAtomic` and that prop's override survived until reload. Unknown and inherited variants resolve to pulse. Catches a missing default and leaking URL overrides. Keep the independent defaults test. Run both files red separately.
- [ ] **Step 4.** In droneNow import STATES from drive.js instead of enumerating three names. Clamp finite state values and derive thrust exactly as before. Extend `droneNow(plan, machine, safetyOpen = false)` and look up `DRONES[plan.drive].variants[plan.variant]` inside droneNow, using the already resolved variant. Put Hz pairs in the variant definitions. Pass that definition and the open flag as extra arguments to levels. No plan gains a key. Leave the exact trolley deepStrictEqual in tests/voices-drone.test.mjs untouched. Tone RMS = plan.level × normalized share × (0.2 + 0.8 × pile). Noise uses its full normalized share only when open. Keep missing-machine silence. In exhaustBursts apply the two factors **after** either ordinary burst recipe only for this drive's beat plan. Preserve the exact old path otherwise. Leave rodClank unchanged.
- [ ] **Step 5.** Add only `DEFAULTS.voiceAtomic: 'pulse'` to settings.js. The existing TRY parser, voiceChoice and ui.js selector already derive that spelling. No new helper or UI change. Document the two independent sources, borrowed whistle, invented hum and unmeasured condenser treatment in voices/README and AGENTS.
- [ ] **Step 6.** Run voices-drone, voices and settings tests singly. `node tools/check-voices.mjs` clean. `PORT=8124 tools/baseline.sh check`. Commit `Give the pile three throbbing voices and keep the condenser beats underneath`.

**Acceptance:** all three choices resolve and differ, with both beat paths covered, 23 PASS.

**Report:** line pairs, gain ratios, source and saved key.

**Reviewer, look hardest at:** the real one-band entry and whether a hardcoded list can silently omit the next machine state.

---

### Task 6: Play it and tell the truth on the card

**Files:** `src/sound.js`, `src/voices.js`, `src/main.js`, `tools/check-voices.mjs`, `tools/voice-test.html`, `tools/voice-render.sh`, `tests/sound-drone.test.mjs`, `tests/voices-drone.test.mjs`, `voices/README.md`, `AGENTS.md`.

- [ ] **Step 1. Tests.** In the existing fake audio context drive a real wheel for one complete revolution in small steps after priming at zero. Use safety and wisp only, a small truck wheel first in wheels, both rods naming the same 0.9 m driver. With 3205 loaded count four distinct beat times, then four with two bands each after `setCatalogue([])`. Compare the scheduled _burst frequencies and gains against ordinary matched controls below gallop speed. With another refit mid-turn require no lost or duplicated beat. Kills testing for a steam chimney, using the truck, silent beats with a drive, unattenuated playback and resetting the beat counter.
- [ ] **Step 2. Tests.** Trigger a real small pile drop as in 3, update Sound without smoke, check the noise stream's gain target rises and returns to zero while both tones continue. Test ordinary lift, excess-pile lift, wreck silence and exhaust solo isolation. Move the camera closer in a mix and check positive detune on both oscillators. Switch variant once, then repeat the same setting. Require exactly two replacements once, old nodes disconnected including the stream, and no live nodes after the train leaves. This catches a separate sound threshold, leaked roar, lost Doppler, muted solo contamination and repeated rebuilds. Drive the one-step pre-braking trace of 3 through the real train and sound stub with low pressure. No safety jet or positive roar target may appear. This kills a second threshold in the mixer.
- [ ] **Step 3. Tests.** Require a card line containing the selected synthesised variant and muffled exhaust from GWR 2251 No. 3205 when matched. An empty catalogue says plain muffled beats and retains the variant. Explicit off names `?voices=off`, no measured attribution. Preserve both earlier drone lines and the old non-drive plain-off line. Catches the current early return in voiceLine, misleading “measured from no machine” for the whole engine and a stale off label. Run the two files red separately.
- [ ] **Step 4.** Pass train.safetyOpen into droneNow. Use the current layer lifecycle, solo gates, wheel timing and working level. In this code any non-diesel outlet already qualifies, and the beat gate already respects `beats`. Do not add a chimney or change other engines' mixing. In voiceLine handle a beat-bearing drone separately, e.g. `Voice: pile hum, synthesised ("pulse"). Muffled beats from GWR 2251 class No. 3205.` Derive attribution from voice.from.exhaust, keep other part sources clear where shown. Pass explicit catalogue status from main's card callback. Keep hasDrive and the existing guarded catalogue load and late card refresh. With voices off the actual source list is empty. Document this in the URL comment and both documents. In tools/check-voices.mjs print a synthesised drone label without “measured from no machine” when the drone keeps beats. Keep the separate catalogue rows and previous non-beating output. Verify the real CLI after registration in 7.
- [ ] **Step 5. Render only the missing case.** Pass `BLOW=1` in tools/voice-render.sh to the render page as `&blow=1` only when set. Feed `safetyOpen` on the existing driven stand-in for that render. Document NAME=lift to keep the closed control. **No new Math.random call before the voices are fitted.** The seeded page must keep noise-stream start offsets identical. A real Train would consume a draw for pressure. Keep the stand-in, the settling step, metadata and catalogue handling otherwise unchanged. Its first rod supplies the actual wheel, both radius sources must agree in 7. `VOICES=off` already returns [] after the expected missing /off/index.json warning. No renderer extraction or condenser bypass. The positive versus shut render in 8 catches a missing flag, and old seeded renders catch a shifted random sequence.
- [ ] **Step 6.** Run sound-drone, voices-drone, voices, check-drone and settings singly, then `node tools/check-voices.mjs`. `PORT=8124 tools/baseline.sh check`. Commit `Play the valves with the jet and name both parts of a driven piston voice`.

**Acceptance:** scheduled beats and live graph agree with the card, 23 PASS.

**Report:** timings, gains, disposal counts and example lines.

**Reviewer, look hardest at:** a positive drop below 0.3 audible after clamping, and the real playback bus with the catalogue emptied.

---

### Task 7: Radium Queen, generated by Astra and registered with her pack

**Files:** Astra creates `generators/train-loco-atomic.mjs`, `packs/train-loco-atomic/manifest.json` and `packs/train-loco-atomic/model.glb`. Builder C owns `src/roster.js`, `tests/atomic.test.mjs`, `tests/voices.test.mjs`, `generators/INSTRUCTIONS.md` and `AGENTS.md`.

- [ ] **Step 1. Tests and staging.** C first adds the real roster assertions. Check exact name, drive, figures, slider step round-trip, nearest 3205 exhaust and four beats. In voices.test extend the “without kinId” assertion for this one invented pack with the exact facts below. Preserve the old assertion for every other such engine. A fictitious real class, mismatched wheel, fallback entry or missing facts must fail. Run red. Write the entry in the working tree for Astra's runtime checks, **no commit yet**. Use `wheels: '6-8-6'`, `kin: 'Invented. Power and weight from the University of Utah X-12 study of 1954, effort and speed chosen for play.'`, drive atomic, figures and sources as pinned, no kinId or voice. Facts `{ arrangement: '6-8-6', cylinders: 2, layout: 'outside', driverMm: 1800, gaugeMm: 1435, units: 1 }`. Correct the roster header's assumption about invented engines without kinId. Do not put these invented facts in the measured catalogue.
- [ ] **Step 2.** C first corrects the “slides up to 0.4 m” sentence in generators/INSTRUCTIONS.md. State that displacement depends on axle overhang, support span and radius, give the Queen table below and require measured clearance. Keep 0.15 m as the usual requirement and document the specific Queen R104 minimum of 0.05 m. C pauses. The orchestrator sends the following brief in full to a **Paseo agent on codex/gpt-6.3-astra** in this worktree.

> Read `generators/INSTRUCTIONS.md` and follow it exactly. Read AGENTS.md, its generation rules and the memory index. Make one deterministic pack, id `train-loco-atomic`, kind `train`, role `locomotive`, passenger service, display name “Radium Queen”, schema 1.4.0. Only write `generators/train-loco-atomic.mjs` and its generated `packs/train-loco-atomic/{manifest.json,model.glb}`. Use scratch/plan3 for notes and temporary checks. Leave the builder's staged or unstaged files alone. No commit, no server, screenshots, images, sound files, downloads or network. Report any ambiguous instruction for the builder to fix.
>
> Reuse `generators/pack.mjs` (node, box, beam, rod, face, prism, ball, sides, axleTruck, save and checks) unmodified. Read `generators/train-loco-pacific.mjs` for connecting rods and crossheads and `generators/train-loco-turbine.mjs` for readback and finish. Lines 734–894 contain triangleGapSq, the box tree, nearest and testBend. Adapt that geometry and traversal machinery to this vehicle's own nodes, never the tender-specific exclusions. Do not edit helpers, src, tools, assets, tests, other generators or packs. Everything is original geometry. Nothing from an existing train game, film, television programme or other game. Do not follow any screen submarine or the real X-12's appearance. No third-party assets or images.
>
> Crude input for provenance and design. A Victorian scientific romance on rails. A great riveted iron hull with a blunt projecting ram prow, brass bands following its ribs. A domed pile amidships with thick round ports in brass bezels. A ring of tall brass control rods slides up through fixed guides on the dome. Within the ring an exposed brass governor with unequal visible details whirls on a vertical spindle. Banks of narrow radiator fins run down both flanks, dark iron until the edges dull red. Leave the ports and drivers visible between them. At the very back a cramped cab with slit windows behind a thick lead wall. Two great outside cylinders and working rods, four coupled axles, a six-wheel truck under the prow and another under the cab. Deep blue-black iron, worn bright brass, copper pipes and dark steel, small white headlamp. No chimney, coal, tender, lettering, logos, face, crew or interior. Make the silhouette and the two moving parts legible from the side.
>
> - Metres, +Z forward, +Y up, baked scale, centred on rail-top. Exactly 23 m over the ends including prow and buffers. Gauge 1.435 m, width at most 3.1 m, height at most 4.6 m **including** full rod lift and governor sweep. Keep normal coupling room. Give as-built bounds matching save and use the actual truck centres for bogieCentresZM. No track.
> - Ten rail wheelsets named wheelset_1 through wheelset_10 in descending Z. 1–3 and 8–10 exactly 0.46 m radius, 4–7 exactly 0.9 m radius on about 2 m centres. No jackshaft or tyres. Each wheelset stands at [0,radiusM,zM], treads contacting at X ±0.665 and ±0.77, tread centres ±0.7175, flanges to −0.025 m. No other part below the rail. Body restsOnZM uses the first and last coupled axle Z. Two separate axleTruck entries on the outer axles of each triple. Include their own frame, springs, axleboxes and all three wheelsets each. No fixed detail intruding into the swing.
> - animation “rods”. One long level coupling rod per side across all four pins and a connecting rod per side from a crosshead ahead to the second driver, wheelset_5. Name that wheel in all four entries. Model the pins on the wheels, crank radius 0.30 m, phases 0 and π/2 on opposite sides on every driver. Match pin position and rod pose at angle zero per “Wheels and rods”. Give each connecting rod actual axleYM, axleZM, lengthM and its own moving crosshead with piston rod centred in its cylinder. Origin at small-end pin, geometry along local −Z. Leave a full stroke in the guides. No hanging static valve gear. Wheelsets, rod and crosshead nodes direct children, unit scale and only the prescribed connecting rotation.
>
> Plan space for the swing before modelling. Use driver Z near +3,+1,−1,−3 m, truck axles near ±6.4, ±8.0 and ±9.6 m. Approximate track departure from the body chord is (z² − 3²)/(2R). Use this estimate for layout and measure the actual swept envelope below.
>
> | Absolute Z | R144, 41.328 m | R104, 29.848 m |
> |---|---|---|
> | 6.4 m, inner | 0.39 m | 0.54 m |
> | 8.0 m, centre | 0.67 m | 0.92 m |
> | 9.6 m, outer | 1.01 m | 1.39 m |
>
> Yaw is about 11° and 15° respectively. An outer wheel can swing beyond the body's straight half-width. Keep the underside of each cylinder and any skirt at least **1.07 m** high wherever a truck wheel reaches (0.92 m tread crown + 0.15 m). A 0.025 m flange can reach 0.945 m at the top, so use at least **1.095 m** above its sweep, higher still for frames and fittings where needed. Check the full connecting-rod stroke, guides and cylinder covers especially at Z 3.5–6.5 m. Keep the outer wheels clear of buffer beams, prow, steps and couplings throughout.
> - moving in this order, both direct root children at their real pivots, unit scale, no initial rotation. `{"node":"control_rods","kind":"slide","axis":"y","by":"rods","travelM":0.6}` and `{"node":"governor","kind":"spin","axis":"y","by":"pile","perMin":120}`. The rods follow the effective regulator with a 1 s time constant in either direction. Give the governor an asymmetric bright marker. Fixed sleeves, valve stems and pipes must clear the entire sweep.
> - Give each round port face its own direct root child with one mesh and one entry in `glows`, e.g. `{"node":"port_1","by":"pile","colour":"#62e4ce","halo":0.9}`. Number them individually. The soft teal halo has a 0.9 m radius around the mesh centre. Keep the face just proud of the hull inside its bezel so the haze can show. Batching all faces together would put one sprite inside the dome. Give the hot fin edges one separate root child with `{"node":"fins","by":"pile","colour":"#902411","above":0.6}` and no halo. Keep bezels and supports separate. Use Paint and masonry (0) for the port faces, Iron (1) on fins, Bright metal (3) for brass. Reserve Glass (2) for the cab slits and Lamp glass (4) for the headlamp so dusk finds them. No Molten or baked emission on the machine-lit nodes.
> - Two exhausts only. One safety at the midpoint of the paired valves on the dome clear of the governor and one wisp over a bank of fins. Give actual outlet coordinates in positionM. No steam, plume, gush or diesel. The connecting rods supply the drain cocks. Normal couplings and rail wheels.
> - Aim at 68,000 triangles (62–74 thousand preferred, 15–80 thousand hard), at most eight materials, under 10 MB. Spend detail on the ports, rivets, fin banks, governor and running gear.
> - Run save and read back the exported GLB and manifest. Check geometry, counts, all named parts and actual rotating pins, both crossheads and cylinder alignment at 48 or more phases per turn. Maximum pin-to-rod error 1 mm. Sweep both moving parts for interference and gauge at full lift.
> - Compile a separate test layout with buildTrack for each radius 144 and 104 and hand L and R. Form bend = R plus radius plus hand plus `*16`. Use one closed run `S16:start S16*19 <bend> S16*20 <bend>`. Traverse one bend from entirely on the entering straight to entirely clear on the exit straight, in both travel directions. Use buildPackVehicle and real Train transforms, advance no more than 2π × 0.9 / 48 m per sample, update world matrices and verify actual distance, yaw and return to straight. Eight traversals. Check all trucks against each other and the rest, including moving gear, cylinders, beams and skirts.
> - Measure sampled vertices against triangles in both directions, pruned by bounding boxes, using Spindle's additional edge-to-edge and piercing tests so crossing faces cannot pass. Cache local triangle trees and transform bounds for each pose. Assert nonempty groups and finite minimum distances. Print each truck's minimum and limiting pair per traversal. **R144 must clear 0.15 m, R104 must clear 0.05 m**, with no intersection on either. Fail generation on any shortfall, missing traversal or incorrect pin travel. Reposition parts and regenerate. Leave the checks in the generator.
> - Run `node generators/train-loco-atomic.mjs` twice, compare both outputs byte for byte. Report paths, dimensions, triangle and material counts, bytes, axle positions, moving travel, outlet positions, measured errors and gaps, hashes and ambiguities. Structural checks only. The orchestrator looks at pictures later.

- [ ] **Step 3.** C resumes. Replace the provisional figure fixture in the integration runs with engineFor and the pack lengths, keeping independent literal expectations. Compare the actual manifest and GLB through buildPackVehicle with roster and brief in atomic.test. Require ten wheels, four rods on the one 0.9 m driver, a control_rods slide by rods and governor spin by pile, both trucks, only safety and wisp, no fallback. Match each numbered port mesh on both sides to its own teal pile glow with radius 0.9 m, plus one fin glow above 0.6 with no halo. This catches merged port faces or haze on the radiators. Exercise the real assembly for the 60 s loaded window, including a part pose at 1 s from rest (0.379 m ±0.002 at full demand, catches a direct throttle binding), exact equality between facts.driverMm / 2000 and the first rod's wheel radius for the render page and hot fins. This catches a visually plausible static pack, wrong wheel order, a misspelled state or schema and a mismatch between test doubles and the generated pack. Rebuild once more against the supplied hashes. Run atomic, voices, pack and train-parts separately and `node tools/check-voices.mjs`. Require the Queen's CLI lines to identify the synthesised hum and 3205 exhaust and whistle without the blanket disclaimer (catches a misleading mixed-source label). Address ambiguities in the contract.
- [ ] **Step 4.** `PORT=8124 tools/shot.sh queen-first 'loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&drive=0&time=12&cam=side&step=0'`. Orchestrator must see the entire cold 6-8-6 on the rails, distinct prow and aft cab, two banks represented in the model with the near one visible, four pins joined, dark ports, lowered rods, no chimney or tender. Send geometry fixes back to Astra before proceeding. Update AGENTS. `PORT=8124 tools/baseline.sh check`. Commit the roster and pack together as `Radium Queen, a generated 6-8-6 with a pile amidships`.

**Acceptance:** deterministic pack, all traversals clear, authentic runtime state, first still confirmed, 23 PASS.

**Report:** Astra's figures, findings, shot path, source match and exact staged paths.

**Reviewer, look hardest at:** actual clearance through entry and exit, the raised rod tips, the generator alone owning the asset files and no invented class passed off as real.

---

### Task 8: Measure the Queen and add her to the baseline

**Files:** `tools/baseline.sh`, `AGENTS.md` (Checking). Keep measurement scripts and logs in scratch.

- [ ] **Step 1.** Run in this checkout. Use the filenames printed by the renderer under scratch/voices. Check all eight lines in each closed-valve drone render including idle, against the Hz in 5 independently of the summary, and require eight readable lines and PASS within 3 dB. Verify full and idle by the raw idle/full peak ratio 0.18–0.22. This detects a dead or mistuned oscillator, ignored variant or unstepped machine.

```bash
export PORT=8124 SEED=7
for v in pulse low bell
do
  TRY=atomic:$v tools/voice-render.sh train-loco-atomic drone 0 1
  node tools/check-drone.mjs scratch/voices/train-loco-atomic-drone-$v.json
done
TRY=atomic:pulse NAME=idle tools/voice-render.sh train-loco-atomic drone 0 0
node tools/check-drone.mjs scratch/voices/train-loco-atomic-drone-pulse-idle.json
TRY=atomic:nope tools/voice-render.sh train-loco-atomic drone 0 1
BLOW=1 NAME=lift tools/voice-render.sh train-loco-atomic drone 0 1
tools/voice-render.sh train-loco-atomic mix 10 1
```

  Compare nope against pulse with `uv run tools/same-sound.py <a.wav> <b.wav> --json-a <a.json> --json-b <b.json>`. This catches fallback to silence or the wrong level. Use a scratch Node meter on the final two seconds of lift and pulse, undoing the 0.9 peak scaling with JSON. Require lift RMS at least 25% higher than pulse and 600–2,400 Hz power at least 10 dB above the shut control. This catches a silent or low-frequency substitute for the roar. Require stereo nonzero mix and driver radius 0.9 (catches missing train or truck-rate stand-in). Report raw peaks too. The meter reads the files programmatically. Builders read its text only.
- [ ] **Step 2.** Use these matched exhaust renders, same speed, work, seed and duration. Page JSON reports the class scale 0.875. Pass 0.7 to the analyser for the net 0.875 × 0.8 after muffling.

```bash
tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
VOICES=off NAME=plain tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
uv run tools/measure_voice.py scratch/voices/train-loco-atomic-exhaust.wav --part exhaust --compare voices/gwr-2251-3205.json --scale 0.7
```

  Measure the plain render with the same command omitting --compare and --scale. Require at least eight clear beats, 1.59 ±0.08 beats/s, source 3205 versus generic and nonzero raw peaks. Expect the missing /off/index.json warning only on the explicit off render. Report both peaks and spectral measurements, including the measured band near 134 Hz. No agreed catalogue-fit tolerance. Wrong radius, false plain fallback or silence fail. Task 5's paired unmuffled Node cases prove both gain and tone changes. The two catalogue choices are different voices, so their peak ratio cannot prove attenuation. Repeat drone pulse with VOICES=off and NAME=plain, require same-sound including peak against pulse (catches turning off the whole voice).
- [ ] **Step 3.** Append four rows. Split out the new rows into their own arrays used by the full set and by a one-time `add-atomic` mode. That mode verifies the existing 23 pairs and most.txt are present, refuses any existing destination, generates **only** these four in a fresh scratch directory via the same make_set and require_view, then copies only new pairs into the record. Normal record on an empty directory now makes all 27. Do not run record again here.

```text
atomic-drive|loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=12&cam=side&step=0|120
atomic-drone|train-loco-atomic|drone|0|1|atomic:pulse
atomic-exhaust|train-loco-atomic|exhaust|2.25|1
atomic-mix|train-loco-atomic|mix|10|1
```

- [ ] **Step 4.** `PORT=8124 tools/baseline.sh add-atomic`. Verify the original inventory unchanged and a second addition refused before capture (catches replacing history). Require pile 0.915–0.921, machine.rods above 0.999 and two finite parts with 0.6 m rod travel. Orchestrator sees the whole running engine with rods up and glowing ports and fins. Validate the baseline drone and source again. Update counts to 11 shots and 16 renders. `PORT=8124 tools/baseline.sh check` twice. Commit `Keep the Queen's drive, hum, beats and moving mix in the baseline`.

**Acceptance:** 27 PASS twice, unchanged originals and measured voices. No listening claim.

**Report:** each peak, RMS and ratio, measured lines, beats, shot path, original checksums verified.

**Reviewer, look hardest at:** eight harmonic lines actually resolved and raw levels compared before file normalization.

---

### Task 9: Run the whole line, inspect the stills and leave the instructions straight

**Files:** `AGENTS.md`, `generators/INSTRUCTIONS.md`. Page scripts and evidence stay under `scratch/plan3/`.

- [ ] **Step 1. Stills.** For each row run `PORT=8124 tools/shot.sh <name> "$Q&<suffix>"` with `Q='loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&step=0.05'`. These are complete address queries after `/?` when joined. Use fresh preferences. The orchestrator must see the following.

| Name | Suffix | Required view |
|---|---|---|
| queen-a | cam=side&track=real&time=12&drive=0&frames=20 | Whole cold engine, rods down, governor at rest, dark ports and fins, ten axles |
| queen-b | cam=side&track=real&time=12&drive=1&warp=18&frames=20 | Same side on ballast, rods raised, governor turned, lit ports without haze, warming fins, wisp only above fins |
| queen-brick-a | cam=side&track=brick&time=12&drive=0&frames=20 | Same cold details and studded track, wheels on rails |
| queen-brick-b | cam=side&track=brick&time=12&drive=1&warp=18&frames=20 | Same hot details, changed crank and governor, brick rails visible |
| queen-roof-a | cam=side&pan=25,28,0.65&time=12&drive=1&warp=18&frames=20 | Brass ring and governor marker visible, clear of valves |
| queen-roof-b | cam=side&pan=25,28,0.65&time=12&drive=1&warp=18&frames=25 | Same governor in a different position, guides clear |
| queen-gear-a | cam=side&pan=0,0,0.48&time=12&drive=1&warp=12&frames=20 | Coupled pins on the level rod and main rod meeting crosshead |
| queen-gear-b | cam=side&pan=0,0,0.48&time=12&drive=1&warp=12&frames=24 | Pins moved together, crosshead slid, no detached gear |
| queen-prow | cam=front&pan=18,8,0.65&time=12&drive=0&frames=30 | Ram, outside cylinders and leading truck, no stack |
| queen-cold | cam=side&time=20.6&drive=0&frames=40 | Headlamp and slit windows lit, cold pile dark, lead wall ahead of cab |
| queen-hot | cam=side&time=20.6&drive=1&warp=30&frames=40 | Same lamps and cab plus bright ports and dull red fins on running engine |
| queen-night | cam=side&pan=0,8,0.65&time=23&drive=1&warp=30&frames=40 | Pile above 0.9, a soft teal haze spilling past each visible brass port rim, separate bright faces, no halo on the fins or light cast on the track |
| queen-lift | cam=side&time=12&drive=0&blow=1&frames=35 | White vertical jet from dome separate from lazy fin steam. This forces ordinary pressure only. |
| queen-card | cam=side&time=12&drive=0&card=1&frames=80 | Page image, name, 6-8-6, atomic steam, 5220/400/150/326.5 with units, pulse and 3205 attribution |
| queen-off | cam=side&time=12&drive=0&card=1&voices=off&try=atomic:low&frames=80 | Page image, plain muffled beats and low, no catalogue credit |

  Compare top-level machine and parts for both side pairs. Cold pile and travel zero, hot pile above 0.75, machine.rods above 0.999, travel 0.6 and differing governor phases. Compare named gear nodes in the close pair. Confirm ten lead wheels. Fixed positive step allows steam to develop after warp. If a detail is occluded or phases coincide, repeat with adjusted pan or frame count and record the actual query. No credit for a state-only visual check.
- [ ] **Step 2. Headless driving.** Use `PORT=8124 tools/page-eval.sh "$D" scratch/plan3/run.js`, `D='loco=train-loco-atomic&trains=1&yard=off&crane=off&step=0&drive=1'`. The script is an async function body. Assert engine id, 160 t behind and length first, then call game.run(0.05) once per sample, counting integer steps. Return first crossings, actual fastIn state just past s 1,870, first derailment, speed, s, machine, clashes. Require all loaded windows through 400 s. Repeat with `&points=fastIn:straight`, then both with `&od=1` stopping at the first wreck. Repeat fast alone with `&n=0` to test the light row. A missing pack, wrong route, unwanted governor on speed or disabled accidents must fail. Check console logs and zero clashes throughout.
- [ ] **Step 3. Real controls.** Fresh D for each scripted run. At 60 s shut by setting game.train.throttle to zero. Sample the shutoff table and count safetyOpen frames, logging pressure and blowing separately. Instrument smoke.emit, forwarding calls, to require high dome jets until lift ceases. Repeat with brake 1, check stop window and exact s for another 10 s. In a fresh stationary run heat against full brake for 36 s, then shut, change dir to −1 and release brake together. Inspect the next step and 5 s as in 3, including jet then shutoff. Finally demand reverse and show actual negative motion. Exercise both handovers at speed. These distinguish delayed control sampling from stored power and a brake that merely hides a kick. No extra permanent URL knobs.
- [ ] **Step 4. Traffic and settings.** Repeat Task 3's full auto table with the actual roster and manifest via runWorld. Enforce all four 3,000 s windows, separate boiler counts and durations, union, peaks, cruise medians and no completed auto pile lift below 1 s. In particular require 8 passenger starts at 2.28–2.31% and 2 light starts at 0.93–0.96%, including the 14.15–14.25 s lifts after release. Keep the deterministic Node numbers separate from the browser's different signal placements and shed traffic. Run `loco=train-loco-atomic&step=0` on auto with normal fleet, crane and yard for 600 s. Require progress and a passenger call, no derailment, no clashes or console errors. Check motion via sampled state. Capture a hot interval with ports above 0.9 intensity and fins lit and a quiet cruise with positive rods despite a zero desk reading. This catches disconnected material or rod state. In a separate page visit `loco=train-loco-atomic&try=atomic:bell,prop:rasp&step=0`. Find all three #voice-choices selects, check data-set, dispatch input choosing low, reopen the card, verify low and the untouched prop override. Reload without try to prove persistence, restore the original test profile preferences. Check card extremes and As built restore the four numbers and retain facts and drive. Catches selectors which paint but never save and slider rounding.
- [ ] **Step 5. Full checking.** Repeat 8's voice measurements and checks for the final pack. Run `npm run test:all`, `node tools/check-voices.mjs`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs` and `PORT=8124 tools/check-alone.sh` (all PASS, inspect output). Rebuild generated packs with their own tracked scripts, no imports or downloads, require clean `git status --porcelain packs/`. Rerun the generator's clearance proof. These guard shared checks, old coupling and deterministic output. The trolley's grown-world and main-line cases belong to plan 1. For a final series smoke test, run page-eval with `loco=train-loco-prop&trains=1&yard=off&crane=off&step=0&drive=1` for 400 s (fast stays on), add `&points=fastIn:straight` for 110 s (wreck), and separately add `&world=1&accidents=off` for 700 s (past a lap, on rails). Same base replacing prop with turbine for 400 s (fast stays on). Require correct id, zero clashes, clean logs. For each old drive brake a fresh run from speed with regulator shut, require exact stand for 10 s. This catches shared routing and hold regressions outside the new pack.
- [ ] **Step 6. Documentation.** Reconcile AGENTS layout rows for drive, train, sky, voices, sound, settings and tests. Add useful URLs `/?loco=train-loco-atomic&drive=1`, `/?loco=train-loco-atomic&try=atomic:bell`, `/?loco=train-loco-atomic&voices=off&card=1`. Correct the global voices-off note. In Engines give sources and standing, the lag, early shutoff and braking advice, handovers, effective auto target, fallback, condenser and provisional choice. In Asset packs and generators/INSTRUCTIONS.md add a worked example from the actual manifest for motion, both glow thresholds, the optional port halo, independent dusk materials, safety and wisp without chimney beats in smoke, and the driver size matching facts. Audit schema precedence, wheel and rod wording against the loader. Update Checking for the 27 items, BLOW render flag and measured results.

  Add this line to Known gaps. “The teal leak round the Queen’s ports is invented. Its soft sprites light nothing.”

  Known gaps must record actual observations and exceptions, including stills only, scripted driving only, sound measured not heard, provisional default, estimated and rigged figures, static far stand-in if used, ordinary boiler lifts in addition to pile lift, piston auto-driver and card extremes. Do not claim an audience heard the roar or a human drove the engine. Spell out that changing hands at speed with the incoming desk shut dumps the pile (about 1.5 s of venting from half pile) before it builds again. A 60 s full run then shutoff gives pile lift to about +24 s and a separate old-boiler lift around +38 s, active at +40 s. Include the accepted longer lift after auto brake release and the comparison with Ashby Belle.
- [ ] **Step 7.** Verify original inventory, run `PORT=8124 tools/baseline.sh check` (27 PASS) and `npm run secrets`. Commit `Document Radium Queen and the checked limits of the three odd engines`. Leave the tree clean. Never push.

**Acceptance:** the orchestrator has inspected every listed view, every numerical gate and all 27 items pass. Any failure goes back to its owning task, followed by the affected checks again. Keep the original reference set intact.

**Report:** checks and failures, actual queries, state windows, valve timing, measured voices, pack costs and clearances, confirmed pictures and limitations.

**Reviewer, look hardest at:** actual motion versus stills, attribution with voices off, the brake-off reversal and the independence of the reference files.

---

## Assumptions (override any)

The review choices on option (b), the one-second minimum, rods, clearance, harmonics, variant lookup, default setting, attribution and minimal render change come from the **orchestrator**. The user can override them. The figures and effect details remain planning defaults.

- Use the normal US mechanical horsepower conversion, whole two-section mass rounded to the card and our own shorter running gear. Keep the 400 kN estimate and 150 km/h service figure. No retuning to match a publicity acceleration claim.
- A closed regulator at rest cannot start the Queen. Moving the reverser with an intentionally open regulator still requests new power. Positive losses vent for the finite pulse above. Pressure alone can also open the valves.
- Keep option (b) for automatic pile lift. The brake guard governs opening. The one-second minimum takes priority for an automatic release already in progress if conditions change early. This edge-case interpretation is the planner's default. It changes none of the four measured traffic runs. Manual lift stays immediate. Accept the occasional longer lift after brake release and count the ordinary boiler independently.
- Smooth control rods for 1 s both ways even under the player's hand, a departure from instant travel in the approved sketch. Keep the same effective input as the pile. Use the measured-clearance gates for each radius and the higher flange allowance in 7.
- Use upper harmonics for small speakers. Pulse is provisional until the user listens. The governor, glow colours, threshold, pulse duration, condenser factors and tone choices are invented. Resolve variants without changing plan shape, keep existing setting names and seeded fixtures and add only the blow-off switch to the renderer.
- Standard passenger service and couplings. The governor and glows work on the full model. Use a 0.9 m halo radius on the ports alone, fading to zero by day. The existing distant stand-in stays static. Keep the loader on major schema 1.

## Risks and limits of verification

- The original Utah report, published starting effort and top speed were not verified. The current voice matcher was run with the proposed facts and selected 3205 for exhaust (168 Hz) and whistle. The working figures and their published basis are separated above.
- The simulations at planning time used existing code, a scratch copy with the proposed pile law and temporary inputs. They did not exercise a production atomic drive, asset, browser traffic, pressure-independent sound or user interaction. No new baseline, pack, renders, clearances or pictures exist from this planning pass. Those checks are the builders' and orchestrator's gates.
- The long ends swing out on tight curves. If the clearance proof fails, move the framing, cylinders or truck centres and regenerate. A static bounding box alone cannot accept the pack.
- Existing scenes share material references, and pressure starts randomly. Isolate glow clones and separate pressure from pile tests. Do not use a smoke-filled positive-step frame as a golden picture. A discrepancy in the running windows calls for logging actual start, load, step, switch and first divergent frame before changing any figure.
