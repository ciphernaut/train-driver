# Odd Engines 3: The Atomic Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Radium Queen (`train-loco-atomic`) runs. Open the regulator and the brass rods rise at once. The pile takes its time, the governor gathers speed, the ports light up and the engine begins to pull. Shut off at speed and it goes on pulling, blowing off through the dome. Nobody else's engine changes.

**Architecture:** Add one row each to `TABLE` and `DRONES`. Keep the piston law, the auto-driver, the old boiler and the existing wheel gear. The train knows when the valves lift even without a smoke pool. The voice and the smoke read the same decision. A pack can give its own materials a machine state to follow.

**Tech Stack:** Plain ES modules, three.js, Web Audio, Node tests, headless Chrome on 8124, Python through `uv`.

**Spec:** [Approved design](../specs/2026-12-25-odd-engines-design.md), especially the shared work, “3. The atomic engine” and “Checking”. Read [plan 2](2026-12-26-odd-engines-2-turbine.md), especially “Deferred”, `AGENTS.md`, `memory/MEMORY.md`, `memory/sound-by-ear.md` and `generators/INSTRUCTIONS.md`.

## Global constraints and order

- One worktree, `odd-engines-3`, from `5085520`. No parallel work, branch changes, merges, pushes, publishing or deployment. The orchestrator serves this checkout with `node serve.mjs 8124`. Leave 8123, other processes and the shared GPU alone. One Chrome tool at a time. Leave `.env` alone. Use only git-ignored `scratch/` for temporary work.
- **1 → 2 → 3** (builder A, proof and driving), **4 → 5** (B, materials and voice plans), **6 → 7** (C, playback and measurement), **8 → 9 → 10** (D, pack integration and checking). GLM or DeepSeek keeps one run of tasks. In 8 the orchestrator gives Astra sole use of the tree for generation, then returns it to D. No builder launches another worker.
- Each builder keeps `scratch/plan3/<letter>-notes.md` with commands, observations, failed mutations and next step. Write a small failing case first, run it and start coding before reasoning at length. Run **one test file at a time** with `node --test tests/<name>.test.mjs`, red then green, except the explicit whole-suite gates. Keep long logs under scratch. Each test below names the fault it must catch. Reviewers actually introduce that fault locally, see the intended failure and undo just their edit. No weakening old assertions or tolerances.
- Builders **never open pictures or sound files**, even as previews. That ends their session. Run the specified tools, read text, JSON and logs, list files. The orchestrator alone inspects each new still and confirms the stated details before acceptance. For every shot require a fresh `.done`, `.png`, `.page.png` and clean console in `scratch/shots/` (remove stale page captures from consideration). “NO FRAME SAVED” fails even on exit 0. Stills only, motion not watched. Sound measured, never heard.
- Each task finishes with the stated checks, `git diff --check`, stage only its named files, inspect the staged diff, commit locally with the given subject and report the hash. **Every task touching src/ ends with `PORT=8124 tools/baseline.sh check`, all items PASS before commit**, including rework. Count 23 through task 8, 27 thereafter. Never refresh an old reference to cure a failure. No changes to yard, shunting, wreck recovery, track or scenery. A change there would need new pre-change coverage with yard and crane on.
- Original work only. No recordings, borrowed art, film, television or game references. No reactor management, new driving controls, cab interior or crew. Preserve the catalogue, piston arithmetic, gallop, clank and rumble. Update the generator contract and voice documentation with the behaviour they describe. Keep each relevant AGENTS paragraph current, with the integrated account in 10.

## Approach and alternatives

Use the existing drive, pack and voice contracts. Copying the piston formula into another law would let its fade and overdrive drift. Reusing heat for pile or forcing blowing would change pressure recovery and make vent time depend on random starting pressure. A transfer pulse needs separate storage because the clamp destroys the evidence immediately. A global emissive finish would light cold engines sharing the material. A dummy steam outlet would give a chimneyless engine visible wheel puffs. Keep those concerns separate and reuse the existing jet and audio graph.

## Review focus

1. A hot engine changes ends with the brake released. Observe the very first frame and the next few seconds (2–3, 10).
2. At cruising speed the desk reads zero. Look for spurious safety steam and a roar with the boiler quiet (3, 6).
3. Two locomotives share the same cached GLB. Only one is hot when night falls (4).
4. A catalogue arrives late, is switched off, or the driver changes the drone while the wheels turn. Four beats still reach the bus (5–7).
5. A fast request can run on the main line. Check the actual leg under the train, and keep the old baseline files intact when adding the Queen (9–10).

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
| Shut at 60 s, no brake, observe +5, +10, +20, +24, +40 s | pile 0.774, 0.602, 0.365, 0.299, 0.134. Speed 107.18, 110.67, 114.66, 115.50, 116.35 km/h | within 0.003 and 0.4 km/h respectively. Still pulling. Pile lift for 23.8–24.05 s (23.90–23.93 measured), off at +24. Ordinary pressure can lift later. |
| Instead shut and brake fully at 60 s | stopped 33.72–33.75 s later at s 1,404 m | +33.4–34.1 s, s 1,398–1,410, then exactly stationary |

**Card extremes.** All 16 min/max combinations, light, level, cold to full for 120 s, each direction and overdrive setting. Four combinations stay at rest (1 kN, 400 t), the other twelve move. Greatest forward speed 72.20–72.23 m/s ordinary, 75 in overdrive, reverse magnitude 15 both. Greatest excursion above 1.04 times the applicable top, in m/s, ordinary/overdrive, within 0.01 of 0.079/0.158 at 1/60 and 0.555/1.253 at 0.05. A **hot** first 0.05 s step at 1 t, 500 kN, 6,000 kW, 20 km/h gives 89.99/125.99 km/h forward (±0.1). Limit pull, leave the integrator alone. The piston fade starts at top and ends at 104%, unlike Spindle's.

### Contracts across tasks

- `TABLE.atomic` says “atomic steam”, uses `pile` and shared draught. Stored pile starts empty, rises with time constant 12 s, falls with 20 s. No steam or revs key needed. Use `pile × pistonPull` both ways while rolling. Regulator shut at rest means no start. Existing full-brake hold still applies. Keep the auto-driver on `_pull`.
- At 5085520 `dropStored` returns the same machine (or null). It reports no amount. Preserve that identity. Add an optional fourth argument `onDrop(state, amount)` for each strictly positive loss. Compare to the incoming shown regulator on transfer as today. For continuous lift use the **same pre-drive machineThrottle sample** as stepMachine. Keep ordinary pressure hysteresis separate. A dropped amount buys `0.5 + 2 × amount` seconds of visible, audible venting even below the threshold. Combine overlapping pulses by later expiry. No new state in old machines.
- No pack glows exist. Use schema 1.4.0 for `pile` motion or `glows`. A glow names a direct root child, its state and an sRGB colour. Optional `above` (default 0) starts a linear ramp to full colour at 1. This lets the fins wait without teaching the engine their name. Clone only the affected materials, clear their names on the clones as Sky already expects for independently lit lamps. No change to Sky's dusk arithmetic.
- `DRONES.atomic` keeps beats. Hum and roar use the existing drone graph. No pack-id switches, smoke-driven audio, synthetic catalogue entry or second sound engine. Defer the real roster entry until the pack lands with it in 8, as AGENTS requires. Use small literal fixtures until then.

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
- [ ] **Step 4.** Change only steam in a scratch copy of the saved JSON. `node tools/same-state.mjs <original> <copy>` must fail on machine (catches omitted stored state). Run `PORT=8124 tools/baseline.sh check` twice unchanged to detect unstable shots or renders. Save a SHA-256 inventory of the original 23 pairs and most.txt outside that directory for 9. Update counts to ten shots and thirteen sounds. Commit `Record Spindle under power and its whine alongside the original 21 items`.

**Acceptance:** 23 PASS twice from unchanged engine code, the new view confirmed.

**Report:** PASS lines, shot paths, machine and parts, peak and tone results.

**Reviewer, look hardest at:** the reference revision, all 21 old rows and whether the engine is really in frame.

---

### Task 2: The pile, the piston law and the pack word that names it

**Files:** `src/drive.js`, `generators/pack.mjs`, `generators/INSTRUCTIONS.md`, `tests/drive.test.mjs`, `tests/pack.test.mjs`, new `tests/atomic.test.mjs`, `AGENTS.md`. Keep the legacy oracle comparisons in drive.test where legacyPull already lives.

- [ ] **Step 1. Tests.** Extend both exact STATES assertions, DRIVES and MACHINE in drive.test. Change the two formerly invalid `pile` cases in drive and pack to `pilee`, still requiring named rejection. Add positive pile spin and slide through both validators. Check schema for pile alone, steam alone, both orders mixed with a jackshaft, ordinary throttle and non-train. These catch stale whitelists, accepting any string, first-item-only scans and a 1.3 return ahead of 1.4.
- [ ] **Step 2. Tests.** In atomic.test use the figures above as literals. A new machine even at full has zero pile. From rest at full get 0.6321 after 12 s and 0.9502 after 36. From 1 to shut or derailed get 0.3679 after 20 s, from 0.8 to 0.2 get 0.4207 after 20 s, within 0.001. Repeat with uneven subdivisions and zero dt. This catches starting hot, a single time constant, choosing rise whenever throttle is nonzero and frame-based decay. Compare fractional losses to 1e-12. Check a drop 0.9 → 0.2 reports one pile loss of 0.7, repeated or upward requests none, NaN drops to zero, null stays null, steam still returns the same object. This kills post-mutation subtraction and accidental raises.
- [ ] **Step 3. Tests.** Compare handPull against **independent** fixed points and the existing frozen legacy piston oracle. At 400 kN and 160 t trailing, full from rest gives 0.8222 ±0.001 m/s². At 20 m/s half pile gives 0.2682 ±0.001, regulator zero or one. Test both directions and overdrive, bare and loaded, stationary shut and full brake, 100%, 102% and 104% of top (half fade at 102%), missing/nonfinite/negative pile as zero and >1 as full. Kills a second throttle multiplier, turbine reverse or fade, division by engine weight alone and NaN. Sweep all card corners as above using production handPull and stepMachine with the existing drag and speed caps. Require finite nonnegative pull and zero at and above 104% including when the step overshoots. This catches a hidden speed clamp, missing cap in topSpeed or an effort floor. Exercise the worst hot step through real Train in 3.
- [ ] **Step 4.** Run the three files singly and confirm the new failures. Add `MACHINE.pileS = 12`, `pileFallS = 20`, optional row field `fallSeconds` selected only when target < current. Keep the old exponential update order. Add stored pile targeting throttle, DRAUGHT, atomicPull and the optional drop callback as pinned. No changes to pistonPull, turbinePull or machineThrottle. Use the existing table-derived STATES for moving. In pickSchemaVersion check **any** pile before steam/jackshaft, preserving older version selection. Document all precedence and lag rules now.
- [ ] **Step 5.** Rerun the files and `tests/train-parts.test.mjs` separately. Regenerate existing authored train packs with their own scripts (only tracked generators with corresponding train manifests), require `git diff --exit-code -- packs` to catch serializer drift. Update AGENTS. `PORT=8124 tools/baseline.sh check`. Commit `Raise and cool the pile at different rates and let it pull by the piston law`.

**Acceptance:** the windows and all old checks hold, 23 PASS. No engine listed without its pack.

**Report:** lag samples, extreme runs, versions and pack diff.

**Reviewer, look hardest at:** raw throttle versus stored pull and the start of the piston fade.

---

### Task 3: Show the driver where the stored steam went

**Files:** `src/train.js`, `tests/atomic.test.mjs`, `generators/INSTRUCTIONS.md` (Exhaust), `AGENTS.md`.

- [ ] **Step 1. Tests.** Build a real Train as in the turbine fixture of train-parts.test using the measured lengths, loads and default start. Check the four-coach and light windows above at both steps, including the actual switch and first wreck, the unbraked shutoff and the separate braking run. Set `sw.mode` before placing. Check the hot extreme first step on an already manual train. These kill swapping the feed after integration, multiplying by throttle again, a wrong weight, a fake top cap and checking express instead of which way the train went.
- [ ] **Step 2. Tests.** Put a safety outlet and a wisp at distinct positions. Record actual smoke.emit calls, distinguishing the high jet by position and vertical speed. With pressure low at dt zero test pile 0.3 and 0.3001 against zero (strict boundary), then at positive dt count 15–17 safety jets over a full second of lift, none once shut, wisp continuing. Test the 60 s shutoff both with and without smoke attached. Keep heat and pressure active and verify ordinary lift independently with cold pile and pressure 1. This catches changing `>` to `>=`, using the smoke pool as the timer, permanent lift, losing ordinary pressure and doubling the outlet.
- [ ] **Step 3. Tests.** In auto at half top, shown throttle zero, brake off, pile 0.6, low pressure, one update must give no pile lift. With the same initial speed and brake on it must lift. Start from separately primed states, inspect that frame even if _drive changes the levers. Check _pull against an ordinary equal-figure train at cold and hot and compare auto speed after 5 s from identical starts. Catches reading shown or post-drive throttle and applying pile to auto traction.
- [ ] **Step 4. Tests.** Prime _hand and _way by updating, heat for 36 s against full brake at a stand. Shut and reverse **in the same frame**, release brake, step once then 5 s. Exact unchanged s, speed zero, pile zero, real jet and finite vent, then silence with low pressure. Open in reverse and require negative speed. Separately stop from 60 s full, hold 10 s and verify no creep, including a descending slope fixture at full brake. Exercise both changes of hands at speed with incoming zero, and partial 0.65 → 0.5 and 0.2 → 0.5 at dt zero. Require 0.8 s of vent for the former ± one step and none for the latter. Check another loss during vent extends only to the later expiry. Confirm no spontaneous vent on first update or turbine transfer. These kill late drop, a brake masking a backwards kick, threshold-only vent, repeated triggering, and a frozen reverser. Also test a hot stationary train shut with brake released and no direction change (kills depending on drop for the no-start guard).
- [ ] **Step 5.** Run atomic.test red. In update age `ventS` by simulation dt to zero before accepting new losses. On the existing hand/way edge, keep the raw incoming drop and take only a pile loss. Capture machineThrottle once before _drive, step then compare pile with that sample. Expose `train.safetyOpen` as ordinary blowing OR live pile lift OR positive ventS. Keep blowing as the old pressure latch alone. Suppress the two extra sources on wreck, clear the pulse there without editing recovery. Use safetyOpen in _puff only where blowing was read. Preserve the original 16/s jet, drains and wisp. No changes in smoke.js. Document the independent sources.
- [ ] **Step 6.** Run atomic, train-parts and drive tests individually. `PORT=8124 tools/baseline.sh check`. Commit `Vent dropped pile steam and lift the valves while the pile outruns the regulator`.

**Acceptance:** all driving and safety windows, stationary reversal with brake off, 23 PASS.

**Report:** times, legs, s, peak speed, pulse durations, jet counts and first reversing frame.

**Reviewer, look hardest at:** the decision surviving a warp without a smoke pool and old boiler pressure never seeing pile lift as its own latch.

---

### Task 4: Let a pack light its own ports and fins

**Files:** `src/drive.js` (shared validation), new `src/glows.js` (model checks), `src/train.js`, `generators/pack.mjs`, `generators/INSTRUCTIONS.md`, `tests/pack.test.mjs`, `tests/train-parts.test.mjs`, `AGENTS.md`. Exercise `src/sky.js` unchanged.

- [ ] **Step 1. Tests.** Supply a real mesh under a named group. Accept a valid list including a node that also moves, empty or absent lists. Reject null/non-list, bad entry, missing or duplicate name, nested-only or empty target, non-emissive material without an emissive property, bad state, colour outside `#rrggbb`, above outside [0,1) or nonfinite. Require offending names/indices. Check 1.4 for glows alone, empty but present, mixed with steam or jackshaft. Each invalid fixture changes one field only to catch a missing check or a version inferred from motion alone.
- [ ] **Step 2. Tests.** Clone a shared-material model twice with an unlisted mesh, a multi-material port, fins, ordinary Glass and Lamp glass. Advance real trains at different pile levels. Require original and neighbour unchanged, port intensity 0/0.5/1, fins dark at 0.6, half at 0.8 and full at 1, correct hex values, return to dark on cooling. Test throttle and absent state too. Call `Sky.prototype.collect` with a minimal receiver (`glowing: []`, a throwing _fire for a glow-only Molten fixture) before and after warming. Ordinary cab and lamp collected, no glow clone in the list or fire. A faulty entry must warn and leave a valid sibling working. Kills shared-material leakage, dropped array members, cumulative colour multiplication, missing threshold and Sky reclaiming a clone.
- [ ] **Step 3.** Run both files red. Add `takeGlows(list)` like takeMoving returning valid specs and named problems, using STATES plus throttle. Define `glowTarget(model, spec)` returning the validated mesh list or a named problem. Share the model-target checks between pack and loader (a small exported helper in `src/glows.js`, no three.js import in drive.js). Validate direct child and descendants with emissive materials before changing any. Strict checkExtras, tolerant loader. A glow changes material only, so can coexist with motion. Use `material.clone()` per target and vehicle, clear clone.name, set emissive once, set emissiveIntensity each update beside moving to the clamped ramp. Keep the far cache unmodified. Document fields, colour, ownership and version precedence in the same change.
- [ ] **Step 4.** Run both files green and repeat the byte check of 2. `PORT=8124 tools/baseline.sh check`. Commit `Give train packs machine-lit materials independent of dusk and other engines`.

**Acceptance:** isolated light on both sides of the threshold, ordinary dusk still works, no pack diff, 23 PASS.

**Report:** materials collected, ramp samples and warnings.

**Reviewer, look hardest at:** scene.clone(true) still shares materials and Sky also tests Molten outside its main loop.

---

### Task 5: Plan the two notes, the roar and the muffled beats

**Files:** `src/voices.js`, `src/settings.js`, `src/ui.js`, `voices/README.md`, `tests/voices-drone.test.mjs`, `tests/settings.test.mjs`, `AGENTS.md`.

**Voice figures** (all invented for play, relative to the existing dronePlan level of half plainRms). Label “pile hum”, `beats: true`, default `pulse`. Two sine layers with harmonics [1] each, then one bandpass noise layer at 1,200 Hz, Q 0.65 for the valves. No extra rod knock. Set the variants' figures as follows. Keep frequencies constant as the pile swells so the throb stays steady. Require the same nominal pitch at idle and full. The smallest separation is 3 Hz because check-drone discards closer neighbours.

| Choice | Hz | Relative figures for the two tones and roar |
|---|---|---|
| pulse | 55, 58 | 1, 0.85, 1.6 |
| low | 43, 47 | 1, 0.65, 1.6 |
| bell | 68, 73 | 0.75, 1, 1.6 |

- [ ] **Step 1. Tests.** For each choice assert those two actual line frequencies, high/low line amplitude ratio within 1%, audible floor at zero pile, full/idle tone gain ratio 5, midpoint 60% of full. Change only pile with revs and draught fixed, then change everything except pile. Noise is zero shut, positive open even at zero pile, unchanged across pile values. Missing machine silences all, NaN maps to cold and excess clamps. These kill a missing state, a speed-driven tone, inaudible second oscillator, reversed variant and a roar that dies just when the pile is dumped. Keep existing exact turbine and trolley tests.
- [ ] **Step 2. Tests.** Use the actual 3205 JSON and a literal 1,800 mm two-cylinder engine. Require nearest exhaust, unmodified fitted 168 Hz, four beats per turn, one unit. Pair with the identical engine without drive. For measured and empty catalogues compare actual first and ordinary bursts at low and high rates at matching work. Each frequency is 0.8 times control, gain 0.35, same attack, duration and Q, nonzero work and same count. Thus the single measured band plays at 134.4 Hz. Assert original entry unchanged. Catches a gain-only “muffle”, scaling before normalization, forgetting the plain early return or retuning shared data.
- [ ] **Step 3. Tests.** With only the empty store expect pulse. Visit with saved low and `?try=atomic:bell,prop:rasp`, then choose pulse, reload, check literal stored key `voiceAtomic` and that prop's override survived until reload. Unknown and inherited variants resolve to pulse. Catches duplicate key derivations and leaking URL overrides. Keep the independent defaults test. Run both files red separately.
- [ ] **Step 4.** In droneNow import STATES from drive.js instead of enumerating three names. Clamp finite state values and derive thrust exactly as before. Extend `droneNow(plan, machine, safetyOpen = false)` and pass variant data and that flag as extra arguments to levels. Tone RMS = plan.level × normalized share × (0.2 + 0.8 × pile). Noise uses its full normalized share only when open. Keep missing-machine silence. In exhaustBursts apply the two factors **after** either ordinary burst recipe only for this drive's beat plan. Preserve the exact old path otherwise. Leave rodClank unchanged.
- [ ] **Step 5.** Export `voiceKey(drive)` from settings.js for known own string drives, null otherwise. Use it in TRY parsing, voiceChoice and building the selector in ui.js. Add DEFAULTS.voiceAtomic. Document the two independent sources, borrowed whistle, invented hum and unmeasured condenser treatment in voices/README and AGENTS.
- [ ] **Step 6.** Run voices-drone, voices and settings tests singly. `node tools/check-voices.mjs` clean. `PORT=8124 tools/baseline.sh check`. Commit `Give the pile three throbbing voices and keep the condenser beats underneath`.

**Acceptance:** all three choices resolve and differ, with both beat paths covered, 23 PASS.

**Report:** line pairs, gain ratios, source and saved key.

**Reviewer, look hardest at:** the real one-band entry and whether a hardcoded list can silently omit the next machine state.

---

### Task 6: Play it and tell the truth on the card

**Files:** `src/sound.js`, `src/voices.js`, `src/main.js`, `tests/sound-drone.test.mjs`, `tests/voices-drone.test.mjs`, `voices/README.md`, `AGENTS.md`.

- [ ] **Step 1. Tests.** In the existing fake audio context drive a real wheel for one complete revolution in small steps after priming at zero. Use safety and wisp only, a small truck wheel first in wheels, both rods naming the same 0.9 m driver. With 3205 loaded count four distinct beat times, then four with two bands each after `setCatalogue([])`. Compare the scheduled _burst frequencies and gains against ordinary matched controls below gallop speed. With another refit mid-turn require no lost or duplicated beat. Kills testing for a steam chimney, using the truck, silent beats with a drive, unattenuated playback and resetting the beat counter.
- [ ] **Step 2. Tests.** Trigger a real small pile drop as in 3, update Sound without smoke, check the noise stream's gain target rises and returns to zero while both tones continue. Test ordinary lift, excess-pile lift, wreck silence and exhaust solo isolation. Move the camera closer in a mix and check positive detune on both oscillators. Switch variant once, then repeat the same setting. Require exactly two replacements once, old nodes disconnected including the stream, and no live nodes after the train leaves. This catches a separate sound threshold, leaked roar, lost Doppler, muted solo contamination and repeated rebuilds.
- [ ] **Step 3. Tests.** Require a card line containing the selected synthesised variant and muffled exhaust from GWR 2251 No. 3205 when matched. An empty catalogue says plain muffled beats and retains the variant. Explicit off names `?voices=off`, no measured attribution. Preserve both earlier drone lines and the old non-drive plain-off line. Catches the current early return in voiceLine, misleading “measured from no machine” for the whole engine and a stale off label. Run the two files red separately.
- [ ] **Step 4.** Pass train.safetyOpen into droneNow. Use the current layer lifecycle, solo gates, wheel timing and working level. In this code any non-diesel outlet already qualifies, and the beat gate already respects `beats`. Do not add a chimney or change other engines' mixing. In voiceLine handle a beat-bearing drone separately, e.g. `Voice: pile hum, synthesised ("pulse"). Muffled beats from GWR 2251 class No. 3205.` Derive attribution from voice.from.exhaust, keep other part sources clear where shown. Pass explicit catalogue status from main's card callback. Keep hasDrive and the existing guarded catalogue load and late card refresh. With voices off the actual source list is empty. Document this in the URL comment and both documents.
- [ ] **Step 5.** Run sound-drone, voices-drone, voices and settings singly, then `node tools/check-voices.mjs`. `PORT=8124 tools/baseline.sh check`. Commit `Play the valves with the jet and name both parts of a driven piston voice`.

**Acceptance:** scheduled beats and live graph agree with the card, 23 PASS.

**Report:** timings, gains, disposal counts and example lines.

**Reviewer, look hardest at:** a positive drop below 0.3 audible after clamping, and the real playback bus with the catalogue emptied.

---

### Task 7: Render the same piston engine the game plays

**Files:** `tools/voice-test.html`, `tools/voice-render.sh`, new `tools/voice-fixture.mjs` and `tests/voice-fixture.test.mjs`.

At this revision the driven stand-in already reads outlets and the first rod's radius. It does not load a real Train. Its expected beat rate uses facts even when a different rod wheel actually turns. Also `VOICES=off` would be treated as a directory. Preserve the non-driven fixtures and old turbine and prop output.

- [ ] **Step 1. Tests.** Extract the driven fixture construction for use by the page and Node. Use a synthetic manifest with a 0.45 m leading wheel, a connecting rod on a 0.9 m wheel, safety and wisp, and deliberately disagreeing 1,600 mm facts. Require 0.9 m at the sound-facing rod, four beats over 1.8π m, actual rate 1.592/s at 2.25 m/s, real outlets only, a settled pile of 0.6 at that throttle, tyres false. Reject a dangling driven rod, missing beat pack or missing usable driver. Use `makeVoiceFixture(engine, manifest, {speed, throttle})` returning train, wheels, rodWheel, radius and settled machine, with a shared `advanceWheels(wheels, distanceM)`. This breaks if the helper substitutes class radius, invents a steam stack or leaves the new stored state cold. Run red.
- [ ] **Step 2.** Use the exported helper on the page. For driven beat plans identify the same first rod wheel the game schedules, represent one wheel per unit and advance by actual distance/radius. Keep real length, name, speed, throttle and exhaust types. Use `hasDrive` and the voice plan's beats flag independently. Preserve the 0.5 s machine lead-in, long settling step, seed and all other fixture arithmetic. Derive expectedBeatsPerS from the wheel actually used. Include pile, driver radius, effective beat scale and safety status for this fixture in JSON. Keep `scale` for the catalogue match (0.875), report net `beatScale` 0.7 separately.
- [ ] **Step 3.** Make `VOICES=off` mean an empty list while ordinary directories still load. Add render-only `BLOW=1` to set safetyOpen for a drone render and `CONTROL=1` for an exhaust reference. For control bypass only the condenser treatment on the stand-in's fitted voice (replace that voice's drone field with undefined after fitting, keep the graph, sources, machine and wheel identical). Require a beat-bearing plan for control and label control JSON. Pass flags only when requested and give each comparison a separate NAME. No runtime test switches. Preserve pre-normalisation peak and add raw pre-normalisation RMS over the final four seconds for all renders of at least six seconds. Silence in a requested positive control fails. Keep measured values distinct from predictions.
- [ ] **Step 4.** Run voice-fixture, sound-drone and check-drone singly. Run `PORT=8124 tools/baseline.sh check` to catch changed legacy fixture output. The real-pack measurements follow in 9. Commit `Render driven piston beats at the actual rod wheel and expose matched controls`.

**Acceptance:** the deliberate radius mismatch resolves correctly, 23 PASS. The page uses the tested helper.

**Report:** fixture rate, controls and baseline.

**Reviewer, look hardest at:** no second beat synthesiser in the tools, no control route into gameplay and no comparing normalized peaks.

---

### Task 8: Radium Queen, generated by Astra and registered with her pack

**Files:** Astra creates `generators/train-loco-atomic.mjs`, `packs/train-loco-atomic/manifest.json` and `packs/train-loco-atomic/model.glb`. Builder D owns `src/roster.js`, `tests/atomic.test.mjs`, `tests/voices.test.mjs`, `generators/INSTRUCTIONS.md` and `AGENTS.md`.

- [ ] **Step 1. Tests and staging.** D first adds the real roster assertions. Check exact name, drive, figures, slider step round-trip, nearest 3205 exhaust and four beats. In voices.test extend the “without kinId” assertion for this one invented pack with the exact facts below. Preserve the old assertion for every other such engine. A fictitious real class, mismatched wheel, fallback entry or missing facts must fail. Run red. Write the entry in the working tree for Astra's runtime checks, **no commit yet**. Use `wheels: '6-8-6'`, `kin: 'Invented. Power and weight from the University of Utah X-12 study of 1954, effort and speed chosen for play.'`, drive atomic, figures and sources as pinned, no kinId or voice. Facts `{ arrangement: '6-8-6', cylinders: 2, layout: 'outside', driverMm: 1800, gaugeMm: 1435, units: 1 }`. Do not put these invented facts in the measured catalogue.
- [ ] **Step 2.** D pauses. The orchestrator sends the following brief in full to a **Paseo agent on codex/gpt-6.3-astra** in this worktree.

> Read `generators/INSTRUCTIONS.md` and follow it exactly. Read AGENTS.md, its generation rules and the memory index. Make one deterministic pack, id `train-loco-atomic`, kind `train`, role `locomotive`, passenger service, display name “Radium Queen”, schema 1.4.0. Only write `generators/train-loco-atomic.mjs` and its generated `packs/train-loco-atomic/{manifest.json,model.glb}`. Use scratch/plan3 for notes and temporary checks. Leave the builder's staged or unstaged files alone. No commit, no server, screenshots, images, sound files, downloads or network. Report any ambiguous instruction for the builder to fix.
>
> Reuse `generators/pack.mjs` (node, box, beam, rod, face, prism, ball, sides, axleTruck, save and checks) unmodified. Read `generators/train-loco-pacific.mjs` for connecting rods and crossheads and `generators/train-loco-turbine.mjs` for readback, animated clearance tests and level of finish. Do not edit helpers, src, tools, assets, tests, other generators or packs. Everything is original geometry. Nothing from an existing train game, film, television programme or other game. Do not follow any screen submarine or the real X-12's appearance. No third-party assets or images.
>
> Crude input for provenance and design. A Victorian scientific romance on rails. A great riveted iron hull with a blunt projecting ram prow, brass bands following its ribs. A domed pile amidships with thick round ports in brass bezels. A ring of tall brass control rods slides up through fixed guides on the dome. Within the ring an exposed brass governor with unequal visible details whirls on a vertical spindle. Banks of narrow radiator fins run down both flanks, dark iron until the edges dull red. Leave the ports and drivers visible between them. At the very back a cramped cab with slit windows behind a thick lead wall. Two great outside cylinders and working rods, four coupled axles, a six-wheel truck under the prow and another under the cab. Deep blue-black iron, worn bright brass, copper pipes and dark steel, small white headlamp. No chimney, coal, tender, lettering, logos, face, crew or interior. Make the silhouette and the two moving parts legible from the side.
>
> - Metres, +Z forward, +Y up, baked scale, centred on rail-top. Exactly 23 m over the ends including prow and buffers. Gauge 1.435 m, width at most 3.1 m, height at most 4.6 m **including** full rod lift and governor sweep. Keep normal coupling room. Give as-built bounds matching save and use the actual truck centres for bogieCentresZM. No track.
> - Ten rail wheelsets named wheelset_1 through wheelset_10 in descending Z. 1–3 and 8–10 about 0.46 m radius, 4–7 exactly 0.9 m radius on about 2 m centres. No jackshaft or tyres. Each wheelset stands at [0,radiusM,zM], treads contacting at X ±0.665 and ±0.77, tread centres ±0.7175, flanges to −0.025 m. No other part below the rail. Body restsOnZM uses the first and last coupled axle Z. Two separate axleTruck entries on the outer axles of each triple. Include their own frame, springs, axleboxes and all three wheelsets each. No fixed detail intruding into the swing.
> - animation “rods”. One long level coupling rod per side across all four pins and a connecting rod per side from a crosshead ahead to the second driver, wheelset_5. Name that wheel in all four entries. Model the pins on the wheels, crank radius 0.30 m, phases 0 and π/2 on opposite sides on every driver. Match pin position and rod pose at angle zero per “Wheels and rods”. Give each connecting rod actual axleYM, axleZM, lengthM and its own moving crosshead with piston rod centred in its cylinder. Origin at small-end pin, geometry along local −Z. Leave a full stroke in the guides. No hanging static valve gear. Wheelsets, rod and crosshead nodes direct children, unit scale and only the prescribed connecting rotation.
> - moving in this order, both direct root children at their real pivots, unit scale, no initial rotation. `{"node":"control_rods","kind":"slide","axis":"y","by":"throttle","travelM":0.6}` and `{"node":"governor","kind":"spin","axis":"y","by":"pile","perMin":120}`. Give the governor an asymmetric bright marker. Fixed sleeves, valve stems and pipes must clear the entire sweep.
> - glows in two dedicated root children. `{"node":"ports","by":"pile","colour":"#62e4ce"}` for the inset port faces only and `{"node":"fins","by":"pile","colour":"#902411","above":0.6}` for the hot edges only. Keep bezels and supports separate. Use Paint and masonry (0) for the port faces, Iron (1) on fins, Bright metal (3) for brass. Reserve Glass (2) for the cab slits and Lamp glass (4) for the headlamp so dusk finds them. No Molten or baked emission on the machine-lit nodes.
> - Two exhausts only. One safety at the midpoint of the paired valves on the dome clear of the governor and one wisp over a bank of fins. Give actual outlet coordinates in positionM. No steam, plume, gush or diesel. The connecting rods supply the drain cocks. Normal couplings and rail wheels.
> - Aim at 68,000 triangles (62–74 thousand preferred, 15–80 thousand hard), at most eight materials, under 10 MB. Spend detail on the ports, rivets, fin banks, governor and running gear.
> - Run save and read back the exported GLB and manifest. Check geometry, counts, all named parts and actual rotating pins, both crossheads and cylinder alignment at 48 or more phases per turn. Maximum pin-to-rod error 1 mm. Sweep both moving parts for interference and gauge at full lift. As in the turbine generator use actual buildPackVehicle and Train transforms over straight, entry, full bend and exit on R144 and R104, both hands, forwards and backwards. Sample at most one forty-eighth driver turn apart. Measure mesh clearances between each swinging truck and the rest including cylinders, rods and steps, at least 0.15 m throughout. Assert real yaw and return to straight. Fail on missing or empty geometry, nonfinite minima, contact or wrong pin travel. Print minima for all eight traversals. Reposition parts to pass, never relax a check. Leave these checks in the generator.
> - Run `node generators/train-loco-atomic.mjs` twice, compare both outputs byte for byte. Report paths, dimensions, triangle and material counts, bytes, axle positions, moving travel, outlet positions, measured errors and gaps, hashes and ambiguities. Structural checks only. The orchestrator looks at pictures later.

- [ ] **Step 3.** D resumes. Replace the provisional figure fixture in the integration runs with engineFor and the pack lengths, keeping independent literal expectations. Compare the actual manifest and GLB through buildPackVehicle with roster and brief in atomic.test. Require ten wheels, four rods on the one 0.9 m driver, two moving nodes, two glows, both trucks, only safety and wisp, no fallback. Exercise the real assembly for the 60 s loaded window, including a part pose and hot fins. This catches a visually plausible static pack, wrong wheel order, a misspelled state or schema and a mismatch between test doubles and the generated pack. Rebuild once more against the supplied hashes. Run atomic, voices, pack and train-parts separately and `node tools/check-voices.mjs`. Address ambiguities in the contract.
- [ ] **Step 4.** `PORT=8124 tools/shot.sh queen-first 'loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&drive=0&time=12&cam=side&step=0'`. Orchestrator must see the entire cold 6-8-6 on the rails, distinct prow and aft cab, two banks represented in the model with the near one visible, four pins joined, dark ports, lowered rods, no chimney or tender. Send geometry fixes back to Astra before proceeding. Update AGENTS. `PORT=8124 tools/baseline.sh check`. Commit the roster and pack together as `Radium Queen, a generated 6-8-6 with a pile amidships`.

**Acceptance:** deterministic pack, all traversals clear, authentic runtime state, first still confirmed, 23 PASS.

**Report:** Astra's figures, findings, shot path, source match and exact staged paths.

**Reviewer, look hardest at:** actual clearance through entry and exit, the raised rod tips, the generator alone owning the asset files and no invented class passed off as real.

---

### Task 9: Measure the Queen and add her to the baseline

**Files:** `tools/baseline.sh`, `AGENTS.md` (Checking). Keep measurement scripts and logs in scratch.

- [ ] **Step 1.** Run in this checkout. Use the filenames printed by the renderer under scratch/voices. Check both tones in **each** render, against the Hz in 5 independently of the summary, and require two readable lines and PASS within 3 dB. Verify `pile` = 1 for full and 0 for idle, raw idle/full peak ratio 0.18–0.22. This detects a dead or mistuned oscillator, ignored variant or unstepped machine.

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

  Compare nope against pulse with `uv run tools/same-sound.py <a.wav> <b.wav> --json-a <a.json> --json-b <b.json>`. This catches fallback to silence or the wrong level. For lift compare raw RMS with pulse, require an increase of at least 25%, and measure 600–2,400 Hz power above the shut control by at least 10 dB using a scratch Node meter on the final two seconds, undoing the 0.9 peak scaling with JSON. This catches a silent or low-frequency substitute for the roar. Require stereo nonzero mix and driver radius 0.9 (catches missing train or truck-rate stand-in). Report raw peaks too.
- [ ] **Step 2.** Compare exhausts. Use these four matched renders, same speed, work, seed and duration.

```bash
tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
CONTROL=1 NAME=control tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
VOICES=off NAME=plain tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
VOICES=off CONTROL=1 NAME=plain-control tools/voice-render.sh train-loco-atomic exhaust 2.25 1 12
uv run tools/measure_voice.py scratch/voices/train-loco-atomic-exhaust.wav --part exhaust --compare voices/gwr-2251-3205.json --scale 0.7
```

  Use a scratch meter for raw spectral comparisons if the catalogue analyser cannot resolve a synthetic plain band. Run the same measurement on control at 0.875 and both plain renders without comparison. Require at least eight clear beats, 1.59 ±0.08 beats/s, source 3205 versus generic, nonzero raw peaks and RMS below half the corresponding control for both. Report peak ratios and spectral measurements, including the downward shift from 168 toward 134 Hz. No agreed catalogue-fit tolerance. Wrong radius, false plain fallback, full-strength beats or silence fail even if the normalized plots look alike. Repeat drone pulse with VOICES=off and NAME=plain, require same-sound including peak against pulse (catches turning off the whole voice).
- [ ] **Step 3.** Append four rows. Split out the new rows into their own arrays used by the full set and by a one-time `add-atomic` mode. That mode verifies the existing 23 pairs and most.txt are present, refuses any existing destination, generates **only** these four in a fresh scratch directory via the same make_set and require_view, then copies only new pairs into the record. Normal record on an empty directory now makes all 27. Do not run record again here.

```text
atomic-drive|loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=12&cam=side&step=0|120
atomic-drone|train-loco-atomic|drone|0|1|atomic:pulse
atomic-exhaust|train-loco-atomic|exhaust|2.25|1
atomic-mix|train-loco-atomic|mix|10|1
```

- [ ] **Step 4.** `PORT=8124 tools/baseline.sh add-atomic`. Verify the original inventory unchanged and a second addition refused before capture (catches replacing history). Require pile 0.915–0.921, two finite parts with 0.6 lift. Orchestrator sees the whole running engine with rods up and glowing ports and fins. Validate the baseline drone and source again. Update counts to 11 shots and 16 renders. `PORT=8124 tools/baseline.sh check` twice. Commit `Keep the Queen's drive, hum, beats and moving mix in the baseline`.

**Acceptance:** 27 PASS twice, unchanged originals and measured voices. No listening claim.

**Report:** each peak, RMS and ratio, measured lines, beats, shot path, original checksums verified.

**Reviewer, look hardest at:** two tones actually resolved and raw levels compared before file normalization.

---

### Task 10: Run the whole line, inspect the stills and leave the instructions straight

**Files:** `AGENTS.md`, `generators/INSTRUCTIONS.md`. Page scripts and evidence stay under `scratch/plan3/`.

- [ ] **Step 1. Stills.** For each row run `PORT=8124 tools/shot.sh <name> "$Q&<suffix>"` with `Q='loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&step=0.05'`. These are complete address queries after `/?` when joined. Use fresh preferences. The orchestrator must see the following.

| Name | Suffix | Required view |
|---|---|---|
| queen-a | cam=side&track=real&time=12&drive=0&frames=20 | Whole cold engine, rods down, governor at rest, dark ports and fins, ten axles |
| queen-b | cam=side&track=real&time=12&drive=1&warp=18&frames=20 | Same side on ballast, rods raised, governor turned, lit ports, warming fins, wisp only above fins |
| queen-brick-a | cam=side&track=brick&time=12&drive=0&frames=20 | Same cold details and studded track, wheels on rails |
| queen-brick-b | cam=side&track=brick&time=12&drive=1&warp=18&frames=20 | Same hot details, changed crank and governor, brick rails visible |
| queen-roof-a | cam=side&pan=25,28,0.65&time=12&drive=1&warp=18&frames=20 | Brass ring and governor marker visible, clear of valves |
| queen-roof-b | cam=side&pan=25,28,0.65&time=12&drive=1&warp=18&frames=25 | Same governor in a different position, guides clear |
| queen-gear-a | cam=side&pan=0,0,0.48&time=12&drive=1&warp=12&frames=20 | Coupled pins on the level rod and main rod meeting crosshead |
| queen-gear-b | cam=side&pan=0,0,0.48&time=12&drive=1&warp=12&frames=24 | Pins moved together, crosshead slid, no detached gear |
| queen-prow | cam=front&pan=18,8,0.65&time=12&drive=0&frames=30 | Ram, outside cylinders and leading truck, no stack |
| queen-cold | cam=side&time=20.6&drive=0&frames=40 | Headlamp and slit windows lit, cold pile dark, lead wall ahead of cab |
| queen-hot | cam=side&time=20.6&drive=1&warp=30&frames=40 | Same lamps and cab plus bright ports and dull red fins on running engine |
| queen-lift | cam=side&time=12&drive=0&blow=1&frames=35 | White vertical jet from dome separate from lazy fin steam. This forces ordinary pressure only. |
| queen-card | cam=side&time=12&drive=0&card=1&frames=80 | Page image, name, 6-8-6, atomic steam, 5220/400/150/326.5 with units, pulse and 3205 attribution |
| queen-off | cam=side&time=12&drive=0&card=1&voices=off&try=atomic:low&frames=80 | Page image, plain muffled beats and low, no catalogue credit |

  Compare top-level machine and parts for both side pairs. Cold pile and travel zero, hot pile above 0.75, travel 0.6 and differing governor phases. Compare named gear nodes in the close pair. Confirm ten lead wheels. Fixed positive step allows steam to develop after warp. If a detail is occluded or phases coincide, repeat with adjusted pan or frame count and record the actual query. No credit for a state-only visual check.
- [ ] **Step 2. Headless driving.** Use `PORT=8124 tools/page-eval.sh "$D" scratch/plan3/run.js`, `D='loco=train-loco-atomic&trains=1&yard=off&crane=off&step=0&drive=1'`. The script is an async function body. Assert engine id, 160 t behind and length first, then call game.run(0.05) once per sample, counting integer steps. Return first crossings, actual fastIn state just past s 1,870, first derailment, speed, s, machine, clashes. Require all loaded windows through 400 s. Repeat with `&points=fastIn:straight`, then both with `&od=1` stopping at the first wreck. Repeat fast alone with `&n=0` to test the light row. A missing pack, wrong route, unwanted governor on speed or disabled accidents must fail. Check console logs and zero clashes throughout.
- [ ] **Step 3. Real controls.** Fresh D for each scripted run. At 60 s shut by setting game.train.throttle to zero. Sample the shutoff table and count safetyOpen frames, logging pressure and blowing separately. Instrument smoke.emit, forwarding calls, to require high dome jets until lift ceases. Repeat with brake 1, check stop window and exact s for another 10 s. In a fresh stationary run heat against full brake for 36 s, then shut, change dir to −1 and release brake together. Inspect the next step and 5 s as in 3, including jet then shutoff. Finally demand reverse and show actual negative motion. Exercise both handovers at speed. These distinguish delayed control sampling from stored power and a brake that merely hides a kick. No extra permanent URL knobs.
- [ ] **Step 4. Traffic and settings.** Run `loco=train-loco-atomic&step=0` on auto with normal fleet, crane and yard for 600 s. Require progress and a passenger call, no derailment, no clashes or console errors. Capture a steady cruise sample with brake and shown throttle near zero, pile >0.3 and below machineThrottle +0.3, pressure quiet and no pile jet. If no such interval on the stopping service, use `loco=train-loco-atomic&service=light&trains=1&step=0` and log the sample. This catches idle-at-cruise and false continuous venting. In a separate page visit `loco=train-loco-atomic&try=atomic:bell,prop:rasp&step=0`. Find all three #voice-choices selects, check data-set, dispatch input choosing low, reopen the card, verify low and the untouched prop override. Reload without try to prove persistence, restore the original test profile preferences. Check card extremes and As built restore the four numbers and retain facts and drive. Catches selectors which paint but never save and slider rounding.
- [ ] **Step 5. Full checking.** Repeat 9's voice measurements and checks for the final pack. Run `npm run test:all`, `node tools/check-voices.mjs`, `node tools/check-layout.mjs`, `node tools/check-signals.mjs` and `PORT=8124 tools/check-alone.sh` (all PASS, inspect output). Rebuild generated packs with their own tracked scripts, no imports or downloads, require clean `git status --porcelain packs/`. Rerun the generator's clearance proof. These guard shared checks, old coupling and deterministic output. The trolley's grown-world and main-line cases belong to plan 1. For a final series smoke test, run page-eval with `loco=train-loco-prop&trains=1&yard=off&crane=off&step=0&drive=1` for 400 s (fast stays on), add `&points=fastIn:straight` for 110 s (wreck), and separately add `&world=1&accidents=off` for 700 s (past a lap, on rails). Same base replacing prop with turbine for 400 s (fast stays on). Require correct id, zero clashes, clean logs. For each old drive brake a fresh run from speed with regulator shut, require exact stand for 10 s. This catches shared routing and hold regressions outside the new pack.
- [ ] **Step 6. Documentation.** Reconcile AGENTS layout rows for drive, train, sky, voices, sound, settings and tests. Add useful URLs `/?loco=train-loco-atomic&drive=1`, `/?loco=train-loco-atomic&try=atomic:bell`, `/?loco=train-loco-atomic&voices=off&card=1`. Correct the global voices-off note. In Engines give sources and standing, the lag, early shutoff and braking advice, handovers, effective auto target, fallback, condenser and provisional choice. In Asset packs and generators/INSTRUCTIONS.md add a worked example from the actual manifest for motion, both glow thresholds, independent dusk materials, safety and wisp without chimney beats in smoke, and the driver size matching facts. Audit schema precedence, wheel and rod wording against the loader. Update Checking for the 27 items, controls and measured results.

  Known gaps must record actual observations and exceptions, including stills only, scripted driving only, sound measured not heard, unchosen default, estimated and rigged figures, static far stand-in if used, ordinary boiler lifts in addition to pile lift, piston auto-driver and card extremes. Do not claim an audience heard the roar or a human drove the engine.
- [ ] **Step 7.** Verify original inventory, run `PORT=8124 tools/baseline.sh check` (27 PASS) and `npm run secrets`. Commit `Document Radium Queen and the checked limits of the three odd engines`. Leave the tree clean. Never push.

**Acceptance:** the orchestrator has inspected every listed view, every numerical gate and all 27 items pass. Any failure goes back to its owning task, followed by the affected checks again. Keep the original reference set intact.

**Report:** checks and failures, actual queries, state windows, valve timing, measured voices, pack costs and clearances, confirmed pictures and limitations.

**Reviewer, look hardest at:** actual motion versus stills, attribution with voices off, the brake-off reversal and the independence of the reference files.

---

## Assumptions (override any)

- Use the normal US mechanical horsepower conversion, whole two-section mass rounded to the card and our own shorter running gear. Keep the 400 kN estimate and 150 km/h service figure. No retuning to match a publicity acceleration claim.
- A closed regulator at rest cannot start the Queen. Moving the reverser with an intentionally open regulator still requests new power. Positive losses vent for the finite pulse above. Pressure alone can also open the valves.
- Use the direct throttle for the brass rods as the pack contract defines it, the effective machine target for the pile and its lift. The governor, glow colours, threshold, vent duration, condenser factors and tone choices are invented. Pulse is provisional until the user listens.
- Standard passenger service and couplings. The governor and glows work on the full model. The existing distant stand-in stays static. Keep the loader on major schema 1.

## Risks and limits of verification

- The original Utah report, published starting effort and top speed were not verified. The current voice matcher was run with the proposed facts and selected 3205 for exhaust (168 Hz) and whistle. The working figures and their published basis are separated above.
- The simulations at planning time used existing code and temporary inputs. They did not exercise a built atomic drive, asset, browser traffic, pressure-independent sound or user interaction. No new baseline, pack, renders, clearances or pictures exist from this planning pass. Those checks are the builders' and orchestrator's gates.
- The long ends swing out on tight curves. If the clearance proof fails, move the framing, cylinders or truck centres and regenerate. A static bounding box alone cannot accept the pack.
- Existing scenes share material references, and pressure starts randomly. Isolate glow clones and separate pressure from pile tests. Do not use a smoke-filled positive-step frame as a golden picture. A discrepancy in the running windows calls for logging actual start, load, step, switch and first divergent frame before changing any figure.
