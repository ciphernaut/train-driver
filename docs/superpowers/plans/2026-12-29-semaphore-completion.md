# Semaphore completion implementation plan

> **For agentic workers** Use superpowers:executing-plans for the tasks below.

**Goal** Give the Garratt room under every signal bridge, make low-speed shunting movements legible, and distinguish the lie of the points from permission to proceed.

**Architecture** Keep block indications in `src/signals.js`, switch indications in the track mesh and pilot movements in `src/shunt.js`. Reuse the ground disc in `src/semaphore.js` for yard movements. Keep the yard out of the block system.

**Tech stack** Plain ES modules, three.js, Node tests and the existing headless Chrome checks.

**Spec** The player's request of 29 December, `memory/semaphores-and-units.md` and the signalling and shunting sections of `docs/agents/track.md`. The choices below are proposals.

## Findings and assumptions

At 628584b the committed Millbrook Mammoth GLB measures 4.490 m above rail top (precise transformed vertices). The track datum sits 0.35 m below rail top. A semaphore boom's nominal 5.5 m gives only 5.5 − 0.7 − 0.1 − 0.35 = 4.35 m under its lower chord. A colour-light backboard reaches down to 7.2 − 1.75 − 0.875 − 0.35 = 4.225 m. Upward rays under overhead heads in a Thornfield Node build with the checker's 80 m stop exclusions found minima of 4.330 and 4.225 m respectively. These are spot measurements without the shed roads, not an exhaustive sweep. Both existing Thornfield checks passed with 2.61 m lateral clearance because they inspect only feet.

- Assume “lower speed” covers shunting discs inside the worked yard and showing where a posted restriction ends. Spur and through-turntable discs already exist. Retain their block protection. Keep existing speeds, braking, coupling, pass-at-danger and reversal rules. A signal box and general scenery are outside this change.
- Assume “lights on poles” means the white/amber spheres beside switches. Replace their appearance in semaphore mode with low, hooded point lanterns with a straight or diverging mark. Keep the information even at a junction. The points can lie for a route while the signal is at danger, and many switches have no signal. Keep the spectacle lamps on arms and discs for night running. Keep the selectable colour lights and steelworks default.
- Adopt the works shed's 5.2 m minimum above rail top across the train's path. Raising only the upper beam leaves suspended heads low. Shrinking the train compromises every other scene.
- Use the pilot's actual movements to drive yard discs. Inferring permission from switch position alone could clear a road while the pilot is stopped or a wreck is present. Adding block claims throughout the yard would change sorting and coupling. A disc permits a particular shunt, which may deliberately approach wagons. It promises no empty road.

## Global constraints

Use original procedural shapes. Preserve British upper-quadrant arms, live style changes, URL precedence, old unlit relics, narrow-only working and existing track looks. Keep board numerals in mph in fives and desk readings in both units. No dispatch controls. Focus on Thornfield, with Ashby Vale as a loading regression only.

Use `tests/assert.mjs`. For each changed test file run `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs` before and after its change. Use scratch/ for captures. Commit locally by path, never push. Include matching track docs and a short `src/changelog.js` summary with player-visible changes. Record remaining limits in `docs/agents/known-gaps.md`.

## Review focus

Check steel between endpoints, hanging heads below raised beams, stale indications after a style rebuild, a pilot reversing with wagons leading, and a speed increase that applies to only one road at a fork.

## Ordered tasks and acceptance criteria

### 1. Reproduce low structures in the checker

- [ ] Extend `tools/check-signals.mjs` and `tests/signals.test.mjs` with an overhead test using transformed geometry against rail-relative track corridors. Sample every track including adjacent and shed roads, with endpoints and a maximum 0.5 m step. Test faces against short oriented corridor boxes, using 2.0 m either side over 4.2 m as in `tests/shed-look.test.mjs`. Include braces and bracket projections. Keep the 2.3 m foot test. Report style, track, offending part and clearance. Document the command in `docs/agents/checking.md`.
- [ ] Accept when a long low beam with both ends outside the corridor fails, a high beam and an adjacent post pass, and the current Thornfield build fails for both styles. Pair this regression with task 2 in one green commit.

### 2. Raise the complete overhead assemblies

- [ ] In `buildSignals` in `src/signals.js`, import `RAIL_TOP` and express heights from the rail. Start with a semaphore top chord 6.1 m above rail and colour-light head centres 6.15 m above rail. Derive hangers, boom, junction extension, legs and braces from those dimensions. Raise or reshape any projecting post bracket in `src/semaphore.js` that fails the corridor check. Keep ground discs, longitudinal positions, signal grouping and stopping distances unchanged.
- [ ] Accept when `node tools/check-signals.mjs scene-thornfield semaphore` and the same command with `lights` report at least 5.2 m overhead and 2.3 m laterally. Repeat for scene-steelworks and test single-leg and two-leg structures, junctions and heads without legs. Confirm the checker sees actual overhead parts on Thornfield.

### 3. Replace the pole spheres in semaphore mode

- [ ] In `src/world.js` separate point display selection from blade updates. Retain a usable `sw.lamp` for existing mine checks. Add a low enclosed lantern with a white straight mark or amber angled mark facing the appropriate branch, visible from both approaches. Keep existing spheres in lights mode. In `src/main.js` apply the effective style on initial load, signal changes and track rebuilds even when `sw.state` is unchanged.
- [ ] In `tests/signals.test.mjs` verify both hands, both states, real and brick track, and repeated style toggles with a stationary switch. Accept when exactly one indicator is visible, blades still update and the lever remains clickable. Run `tests/mine.test.mjs` and check the lantern fits the bay and avoids the lever. No extra scene lights.

### 4. Expose a yard movement for the discs

- [ ] In `src/shunt.js` expose a read-only `shunt.movement` giving the current road index, direction in yard coordinate u, leading and trailing positions and target, or null. Derive it from actual route and run steps, including initial withdrawal, reception exchanges and the pilot moving aside. Use the leading vehicle in the direction of travel. Reset on idle, interruption, wreck or completion. Avoid status-string parsing.
- [ ] Add deterministic `tests/shunt-signals.test.mjs` cases for fetching, propelling, reversing short of the first points, exchanging, waiting and interruption. Accept when the movement follows each change of road and direction, including when a cut leads, and observing it changes no job, points, speed or block.

### 5. Draw and work the low-speed discs

- [ ] In `src/signals.js` build a separate list of yard discs for a worked semaphore yard from `shunt.net.roads`, `set`, `div` and `spot`. Place one facing inward on the lead before the ladder and outward-facing discs at the exits from individual sidings and the reception road toward the ladder. Deduplicate shared approaches. Use the existing sideways clearance search, checking other discs, levers and boards. Keep them out of `net.signals` and block exits. Wire the optional shunt through initial and repeat builds and updates in `src/main.js` and the checker.
- [ ] Reuse `semaphoreHead({base:'ground'})` and `showSemaphore`. Clear only the disc crossed by an active move in its facing direction with the route set, hold through passage, then restore it. Do not clear for an unrelated road or a paused job. Where the player is working the yard independently, leave pilot indications inactive and visibly distinguish them from the operational block discs. Do not place pilot discs in an unworked yard.
- [ ] Accept when task 4's tests show horizontal and 45-degree states and matching lamps, no stale clear on reversal or style change, and no duplicate turntable or spur disc. Check a pilot-less scene, yard off, a guest train, and the existing desk repeater and turntable protection. Confirm every intended Thornfield site is placed and clear of stock.

### 6. Show where slow running ends

- [ ] In `src/limits.js` add a companion to `speedBoards(net, line)` for increases. Use the same directional walk, rounding and 250 m grouping so a short gap between equally slow curves produces no false release. Show the next higher applicable board value, capped at line speed, only where all applicable paths agree. Defer ambiguous changes to separate roads. Exclude buffers, the pit, yard interiors and advisory changer boards. Keep lower limits at entry and avoid duplicate faces. Draw via the existing board placement in `src/signals.js` in semaphore mode.
- [ ] In `tests/limits.test.mjs` cover a single curve, repeated curves, stepped limits, a split and merge, both directions, the shed loop and foundry. Accept when no board offers a higher speed into a slower road, the shed and old-line entry boards remain, and changer advice in either style and driving laws are unchanged.

### 7. Verify the result in play and land

- [ ] Use `tools/page-eval.sh` with explicit scene-thornfield and train-loco-garratt to sample passage beneath a bridge in both styles, and a pilot cycle including a reversal. Inspect `tools/shot.sh` views from the side and cab by day and night, including lanterns with a red signal, discs, a speed change and the overhead gap. Check that higher arms remain readable on approach. Record any unobserved motion separately from stills.
- [ ] Run the checker in both styles, `node tools/run-world.mjs scene-thornfield 3000`, relevant shed and coupling page checks, capped `npm run test:all` (12G, 420 s), and `PORT=8124 tools/baseline.sh check` against the checkout's server. Inspect intentional visual differences before updating affected references. Accept with no new clashes, derailments or timetable regressions, all tests and every baseline item passing. Update the stale semaphore checklist in `TODO.md` and the verified limits in the agent docs.

## Risks and verification limits

The checker approximates stop exclusions. The browser run must cover the actual layout. A model height alone cannot rule out side strikes on curves. A change of direction inside the ladder may cross no disc. The unworked far ladder has no pilot authority to display. The proposed lantern marks and speed recovery boards are game conventions, without a verified historical railway attribution. No motion or proposed visuals were checked during planning.
