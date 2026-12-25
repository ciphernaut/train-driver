# Steelworks world, plan 2: the works themselves

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the stand-in boxes of `scene-steelworks` into a steelworks: plant, stops, wagons and scenery, drawn at a weight a tablet can carry.

**Architecture:** Everything seen is a generated pack. Big plant is `prop` packs of its own (spec engine change 4), stood by the scene's `packs` list from layout labels; places where trains call are `stop` packs; small scenery is the scene pack's own model, built by a module of its own so the layout's author and the scenery's author do not share a file. Generation goes to Astra with the four-point brief of `AGENTS.md`; the engine work, placing, and every visual check are the session's own.

**Tech Stack:** three.js, plain ES modules; `generators/pack.mjs`; `tools/shot.sh`.

**Spec:** `docs/superpowers/specs/2026-12-25-steelworks-world-design.md`. Plan 1 (`2026-12-25-steelworks-1-the-railway.md`) is done; the district and its labels are described in `AGENTS.md`, "The steelworks".

## Global Constraints

- `AGENTS.md` hard rules: original work only (no real works, maker's model or game), invented names, commit locally, never push, stage by name, `uv` for Python, `scratch/` for scratch.
- Engine and `generators/INSTRUCTIONS.md` change together.
- Ashby Vale, `?scene=none` and grown worlds unchanged: `npm test`, both checks, and `node generators/scene-ashby-vale.mjs` leaving its pack unchanged, after every task.
- Nothing fixed below 6.0 m over any track; every part of a placed thing 12 m from any track it does not serve (a stop pack keeps its own corridor rule); 3.4 m clear of raised track.
- Weight: the worst still no more than 2.5 million triangles (`render.triangles` from `tools/shot.sh`); today the district draws 1.0 million. If it cannot be met, say so and say what was cut.
- A generated pack rebuilds byte for byte. Each is looked at in a still before it is called done; stills are stills.
- The railway's labels and stop names do not change. Any change to the layout re-runs `tests/steelworks.test.mjs` and `node tools/check-layout.mjs scene-steelworks`.

## Review Focus

1. A plant pack placed where the ground is not level (the works' hills): it must not float or bury. The works' ground is levelled (Task 2) and a still from the side of each plant is looked at.
2. A plant pack's chimney smoke and moving parts when the pack is turned (`turnDeg`) and stood at a skew: smoke must rise from the chimney top, not from where it would be unturned. (Task 1 test.)
3. Steam off (V): nothing in the works may depend on smoke to look whole. (Stills with `steam=off`.)
4. A train standing at each raised bunker: wagons clear the stop's structure on both sides and above. (Task 4 still with a train at the stop.)
5. A missing plant or stop pack: the district still loads, with the stand-in or nothing there, and a console warning. (Task 1 test; Task 6 by renaming one pack away and loading.)

---

### Task 1: Plant packs (engine change 4)

**Files:** `generators/pack.mjs` (a `prop` path in `save`), `src/scene.js` (prop packs' `moving`, `smoke`, `vents`), `generators/INSTRUCTIONS.md` ("kind: prop"), `tests/props.test.mjs`

**Interfaces:**
- A generated prop pack's manifest: `"prop": { "lengthM", "widthM", "heightM", "moving": [...], "smoke": [...], "vents": [...] }`, the three lists exactly as a scene prop's (INSTRUCTIONS "Moving parts and smoke"), positions in the pack's own axes. Origin on the ground at the middle of the footprint, +Z the front, stands exactly on the ground and may reach 0.5 m below it.
- `save(id, displayName, input, { prop: true, moving, smoke, vents })` in `generators/pack.mjs` writes it; budget 40,000 triangles, 8 materials, 10 MB. Existing kinds are untouched (their packs rebuild byte for byte).
- `src/scene.js`: each placed copy of a prop pack registers its movers, stacks and vents through the copy's own matrix, into the same lists the scene's props use (so V and the `scenery` figures cover them). Export the small pure helper that does the transform so it can be tested: `placedSpot(at: [x,y,z], matrix: Matrix4) -> Vector3`.
- Chimneys: no fixed count in the engine. Measure one chimney's cost (`render.drawMs` with 0, 6 and 20 stacks) and write the figure and a sensible ceiling into INSTRUCTIONS in place of "six".

- [ ] Test first (`tests/props.test.mjs`): a smoke spot at `[2, 14, -3]` on a copy placed at `(100, 5, -40)` turned 90 degrees lands where it should; a pack whose manifest is missing is skipped with a warning (already so: pin it).
- [ ] Implement; a throwaway generated prop pack with a chimney and a flywheel, stood twice at different turns in a throwaway scene, seen in a still; delete both.
- [ ] Docs; commit.

### Task 2: The works' ground

**Files:** `src/world.js` (`makeGround`), `generators/scene-steelworks.mjs`, INSTRUCTIONS

- A `terrain.countries` entry may carry `"level": true`: inside it the built-in hills are pressed flat to the level of the track (blending out over its wavering edge), as a stop's `clearM` does. May be given as a list of overlapping patches so the works is not one round blot: the generator lays three or four along the circuit and the bunkers.
- [ ] Still before and after from `at=castHouse,60,-200,110,-90,-28`: no hill inside the works, the river still in its channel, dry country in `?world=3` unchanged (`scenery` figures equal).
- [ ] Docs; commit.

### Task 3: Wagons (Astra, briefed 2026-12-25)

`train-wagon-ore-hopper`, `train-wagon-coal-hopper`, `train-wagon-torpedo`, `train-wagon-coil`, `train-wagon-bolster`, each with its load as a root node `load`.

- [ ] On hand-back: `node generators/<id>.mjs` for each (byte-identical); weights in `trailingT` (`src/roster.js`: hoppers 60 t loaded, torpedo 150 t, coil 55 t, bolster 50 t: estimates, say so in the comment); INSTRUCTIONS gains the `load` node if Astra found it missing.
- [ ] The layout's trains take them (ore: 8 ore hoppers; coal: 7 and 6 coal hoppers; hot metal: 3 torpedoes; steel: coil, coil, bolster, bolster, van). Re-run the steelworks test (train lengths change the blocks).
- [ ] A still of each train from the side, both track looks. Commit.

### Task 4: Stops (Astra, after Task 3 returns)

Ten stop packs, placed by `id` on the layout's stops. Facts for the brief, taken from the layout: every stop stands on a loop 16 studs (4.59 m) from another track on one side (say which side for each: read it from the plan drawing `scratch/steel/plan.png` and the generator), except the two bunkers.

| Pack | At | Notes for the brief |
|---|---|---|
| `stop-ore-mine` | `oreMine` | headframe with winding wheels (spin), screens over the track (6.0 m clear), tip |
| `stop-coal-pit` | `coalMine` | a different headframe, washery, loading screens, pit-head baths |
| `stop-ore-bunkers` | `oreBunkers` | raised: rails 7.46 m over the ground, 80 m long, its own deck and legs, bins under, open to the furnaces' side |
| `stop-coke-bunker` | `coalBunker` | raised, as above, a coal bunker with a conveyor housing |
| `stop-power-stage` | `powerStage` | coal stage and tippler beside the power station |
| `stop-cast-house` | `castHouse` | long open-sided shed over the track, runners, glow (Molten finish) |
| `stop-melting-shop` | `steelShop` | tall shed the track enters at one side, mixer bay |
| `stop-slag-bank` | `slagBank` | a tipping edge with a low wall and a bank of slag |
| `stop-rolling-mills` | `mills` | a loading bank under a crane gantry in front of long sheds |
| `stop-wharf` | `wharf` | quay edge, two luffing cranes (their jibs may rock slowly), sheds |
| `stop-works-halt` | `halt` | a plain timber platform with a shelter and a gate |

- [ ] The raised stops' `lengthM` in the layout equals the pack's (the engine warns otherwise).
- [ ] Stills of each with a train standing at it; Review Focus 4. Commit in two or three batches.

### Task 5: Plant (Astra, after Task 1)

Prop packs, each up to 40,000 triangles: `plant-blast-furnaces` (three furnaces, stoves, downcomers, skip bridges; about 70 m high), `plant-coke-ovens` (battery, quenching tower with steam, coal tower), `plant-melting-shop-bays` (if the stop alone is too small), `plant-rolling-mills` (three long sheds, 200 m), `plant-power-station` (boiler house, two chimneys, two cooling towers), `plant-substation` (transformers, gantries), `plant-gas-holder`, `plant-conveyor` (the inclined conveyor from the ovens to the furnaces).

- [ ] Where each stands is worked out first, in the generator, from labels (furnaces between `oreBunkers` and `castHouse`; coke ovens by `coalBunker`; mills inside the circuit behind `mills`; power station and substation outside `powerStage`), and each footprint is checked 12 m from all track by `makeGround(...).at` in the generator.
- [ ] Stills; steam off; the triangle count. Commit per pack or pair.

### Task 6: Small scenery and the last look

`generators/steelworks-scenery.mjs` (Astra): props and rules for the scene pack's own model, 60,000 triangles: terraces and a chapel and a pub for the town, allotments, walls, gas lamps, pipe-bridge trestles and spans, the quay wall (a prop repeated along the river's straight reach), pylons from the substation to the works, stock heaps and scrap on `works` ground, grimy trees and scrub elsewhere. It exports its rules; `generators/scene-steelworks.mjs` imports them and stays the layout's.

- [ ] Stills of the town, the quay, the works from above and from a train; Review Focus 3 and 5; the weight.
- [ ] `AGENTS.md` (The steelworks, Known gaps), `TODO.md`; the report to the user: what is there, what was seen in stills only, the weight, and what was cut.
