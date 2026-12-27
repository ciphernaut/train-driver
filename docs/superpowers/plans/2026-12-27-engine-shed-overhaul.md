# Engine Shed Overhaul (Thornfield) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thornfield's engine shed holds 11 engines under a full-depth roundhouse with open roads, looks like an engine shed by day and night, and has a through road straight over the turntable that a train with wagons may cross while the table is held.

**Architecture:** The shed's geometry and rules that need no drawing move out of `src/yard.js` into a new pure module `src/shed.js` (testable in Node). `src/yard.js` keeps the drawing and the jobs, gains the through working, and reads every size from the layout's `yard` definition, whose defaults are today's values so the first world does not change. Thornfield's generator lays the loop and asks for the new shed.

**Tech Stack:** Plain ES modules, three.js, no build step. Tests with `node --test` (`npm test`). Browser checks by `tools/page-eval.sh` and `tools/shot.sh` in headless Chrome.

**Spec:** `docs/superpowers/specs/2026-12-27-engine-shed-overhaul-design.md` (read it first; this plan argues from it).

## Global Constraints

- Read `AGENTS.md`, `memory/MEMORY.md`, `docs/agents/track.md` and `docs/agents/checking.md` before starting.
- Work in a git worktree from the newest commit, with its own server: `node serve.mjs 8124`, and `PORT=8124` for every tool. Never the system temp directory: `scratch/`.
- The first world's shed does not change: `PORT=8124 tools/baseline.sh check` must PASS on every item after any task that changes `src/`.
- A layout whose `yard` names none of the new options gets today's shed exactly: 6 roads of 112 studs, 15 degrees apart, roof from 16 m, filled in the order `[1, 4, 2, 3, 0, 5]`.
- Thornfield's `yard`: `stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works'`.
- The table stays 96 studs (27.6 m). Roads are 15 degrees apart.
- The Thornfield pack is rebuilt by its generator (see how `packs/scene-thornfield/` is made in `generators/`), never edited by hand.
- Original work only; nothing third-party is needed.
- Commit locally after each task (the hooks run gitleaks; never `--no-verify`). Never push.
- Docs change in the same commit as the code they describe.
- A visual change is not reported as working until its still has been looked at. Stills are stills: say what was not watched moving.

## Review Focus

1. **A train longer than the loop held at the disc:** its tail stands on the south line. Expected: the blocks hold the next train behind it, nothing clashes, and it moves off when the table lines up. (Task 3, scenario `held-long`.)
2. **The player gives a train back to the auto-driver while it stands on the table or the loop:** expected: it is driven on over the table and out to the south line, and the table stays held until it is clear. (Task 3, scenario `let-go`.)
3. **An engine coming home while a train is crossing, or waiting at the disc:** expected: the engine waits behind as at any signal, then is taken by the shed as today; never two things on the table. (Task 3, scenario `home-behind`.)
4. **A wreck in the pit:** expected: the shed starts no move until the breakdown crane has cleared it, then carries on; engines out on the line are not lost. (Task 3, scenario `pit`.)
5. **`?yard=off`, `?hide=yard` and the first world:** expected: with no shed built the loop is a dead end each side exactly as a `TTE` end is today (a train stops at it), and nothing throws. (Task 2, test `the loop without a shed`.)

---

## File structure

| File | Responsibility |
|---|---|
| `src/shed.js` (new) | Pure: the `yard` definition's defaults, where the table stands, the fan of roads, which road an engine takes, where it stands on it, how far the ground is levelled. No three.js, no DOM |
| `src/yard.js` | Draws the shed (both looks), moves engines, and works the through road |
| `src/limits.js`, `src/layout.js` | A run's `limit` (metres a second) |
| `src/train.js`, `src/signals.js` | Only what the through working needs: the table as a section a train may be refused |
| `src/main.js` | Passes the trains to the shed; uses `shedClear` |
| `generators/thornfield-line.mjs` | The loop, the `yard` definition |
| `tests/shed.test.mjs` (new), `tests/thornfield.test.mjs`, `tests/limits.test.mjs` | Node tests |
| `tools/shed-checks/*.js` (new) | Scripts for `tools/page-eval.sh`: one per through-working scenario |

---

### Task 1: The shed's geometry as a pure module, with the new options

**Files:**
- Create: `src/shed.js`, `tests/shed.test.mjs`
- Modify: `src/yard.js` (use it; no change in what the first world draws or does), `src/main.js:32,198,328-340`, `src/layout.js:22-24` (the comment)

**Interfaces:**
- Produces (all in `src/shed.js`, lengths in metres unless said, angles in radians, layout coordinates):
  - `TABLE_R` = `48 * STUD_M`; `FAN` = 15 degrees.
  - `shedDef(def)` → `{ arrive, depart, spares, stalls, open, road, roofFrom, look, side }` with defaults `stalls 6, open 0, road 112, roofFrom 16, look 'plain'`. Throws if `2 * open >= stalls`, or `look` is neither `'plain'` nor `'works'`.
  - `shedPlace(track, def)` → `{ x, y, out, arrive: { seg, x, y, th }, depart: { seg, x, y, th }, through }`. Roads that cross: as `yardPlace` today (same errors). Roads that face each other on one line (`cos(a.th - b.th) < -0.999`, ends `2 * TABLE_R` apart within 0.3 m, the line of one passing within 0.3 m of the other's end): `through: true`, the table midway, `out` the perpendicular on the side away from the running line (the side opposite the one the road on shed curves in from; `def.side` `'left'`/`'right'` of the road on shed's heading overrides). Anything else throws `'yard: the two roads neither cross nor face each other'`.
  - `shedRoads(def, out)` → `[{ angle, len, roofed }]`, `stalls` of them, `angle = out + (i - (stalls - 1) / 2) * FAN`, the first and last `open` not roofed, `len = road * STUD_M`.
  - `fillOrder(stalls, open)` → road indices in the order engines take them. `fillOrder(6, 0)` is `[1, 4, 2, 3, 0, 5]`. With `open > 0`: from the middle outwards, two roofed then one open, by turns, until all are listed.
  - `parkRho(engineLen, road, def)` → the distance from the table's middle to the engine's middle. `look: 'plain'`: today's `TABLE_R + min(roofFrom + 2, road.len - 2 - engineLen / 2)`. `'works'`, roofed: nose 2 m outside the doorway (`TABLE_R + roofFrom - 2 + engineLen / 2`), but the end nearer the pit never closer to the pit's edge than 3 m. `'works'`, open: the middle of the road.
  - `shedClear(def)` → `TABLE_R + road * STUD_M + 10`.
- `src/yard.js` keeps exporting `yardPlace(track, def)` (adds `pos`, a `THREE.Vector3`, to `shedPlace`'s result) and `buildYard`; `YARD_CLEAR` is removed in favour of `shedClear(def)`.

- [ ] **Step 1: Write the failing tests** in `tests/shed.test.mjs`:

```js
test('a yard that says nothing is today\'s shed', () => {
  const d = shedDef({ arrive: 'a', depart: 'b' });
  assert.deepEqual([d.stalls, d.open, d.road, d.roofFrom, d.look], [6, 0, 112, 16, 'plain']);
  assert.deepEqual(fillOrder(6, 0), [1, 4, 2, 3, 0, 5]);
  assert.ok(Math.abs(shedClear(d) - (48 + 112) * STUD_M - 10) < 1e-9);
});
test('eleven roads, two open at each end, fifteen degrees apart', () => {
  const r = shedRoads(shedDef({ stalls: 11, open: 2, road: 130 }), 0);
  assert.equal(r.length, 11);
  assert.deepEqual(r.map(x => x.roofed), [false, false, true, true, true, true, true, true, true, false, false]);
  for (let i = 1; i < 11; i++) assert.ok(Math.abs(r[i].angle - r[i - 1].angle - Math.PI / 12) < 1e-9);
  assert.ok(Math.abs(r[10].angle - 75 * Math.PI / 180) < 1e-9);
});
test('engines take roofed and open roads by turns, each road once', () => {
  const o = fillOrder(11, 2);
  assert.deepEqual([...o].sort((a, b) => a - b), [...Array(11).keys()]);
  assert.ok([0, 1, 9, 10].includes(o[2]), 'the third engine stands in the open');
  assert.ok(o.slice(0, 2).every(i => i >= 2 && i <= 8));
});
test('a long engine under the roof: nose out, tail clear of the pit', () => {
  const def = shedDef({ stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works' });
  const road = shedRoads(def, 0)[5];
  for (const len of [8, 16, 26.6]) {
    const rho = parkRho(len, road, def);
    assert.ok(rho - len / 2 >= TABLE_R + 3 - 1e-9, `tail clear at ${len} m`);
    assert.ok(rho + len / 2 <= TABLE_R + road.len, 'short of the back wall');
  }
  assert.ok(Math.abs(parkRho(16, road, def) - 16 / 2 - (TABLE_R + 8 - 2)) < 1e-9, 'nose 2 m out of the doorway');
});
test('roads that cross, roads that face, and roads that do neither', () => { /* see below */ });
test('bad definitions throw', () => {
  assert.throws(() => shedDef({ stalls: 4, open: 2 }));
  assert.throws(() => shedDef({ look: 'grand' }));
});
```

  The `cross / face / neither` test compiles three small layouts with `compile` from `src/layout.js` (model them on the runs at `src/layout.js:405-406`): the default layout (expect `through: false` and the same `x, y, out` as `yardPlace` gives today, to 1e-9: capture today's numbers before changing anything); two `TTE` pieces facing each other 96 studs apart off a straight running line (expect `through: true`, the table midway, `out` pointing away from the running line); the same 100 studs apart (expect the `neither` error).

- [ ] **Step 2:** Run `node --test tests/shed.test.mjs`. Expected: FAIL, `Cannot find module '../src/shed.js'`.
- [ ] **Step 3:** Write `src/shed.js` to the interfaces above.
- [ ] **Step 4:** Run `node --test tests/shed.test.mjs`. Expected: PASS.
- [ ] **Step 5:** Change `src/yard.js` to take every size from `shedDef(def)` and the functions above (`R`, `STALL`, `FAN`, `ROOF_FROM`, the roads loop, `parkAt`, the fill order in `addEngine`, the roof and walls over roofed roads only). Change `src/main.js` to use `shedClear(yardDef)` and to stock up to `roads.length - 1` as now. With `open > 0` and `look: 'plain'` the open roads are simply bare track (the new look is Task 4).
- [ ] **Step 6:** Run `npm test` and `PORT=8124 tools/baseline.sh check`. Expected: all pass; every baseline item PASS (the first world's shed is unchanged to the pixel tolerance the baseline uses).
- [ ] **Step 7:** Commit: `The engine shed's geometry is a pure module (src/shed.js) and a layout may size it: roads, open roads, road length, apron`.

---

### Task 2: Thornfield's loop and a run's speed limit

**Files:**
- Modify: `generators/thornfield-line.mjs:156` (`trunkRun`), `:299-300` (the two shed runs), `:310` (`yard`), `src/layout.js:196` (beside `run.old`), `src/limits.js:17,31`, `tests/thornfield.test.mjs`, `tests/limits.test.mjs`, `packs/scene-thornfield/` (regenerated), `docs/agents/track.md`

**Interfaces:**
- Consumes: `shedPlace`, `shedRoads`, `shedDef`, `TABLE_R` from Task 1.
- Produces: a run key `limit` (metres a second) → `seg.limit` on every segment of the run; `curveLimit(seg)` is also at most `seg.limit`; `speedBoards` stands a board where a train meets a lower `seg.limit`, as it does for `seg.old`. Thornfield's layout with `shedArr` and `shedDep` facing each other and `yard: { arrive: 'shedArr', depart: 'shedDep', stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works', spares: 'all' }`.

- [ ] **Step 1: Write the failing tests.** In `tests/limits.test.mjs`: a segment with `limit: 4.5` and no curvature has `curveLimit` 4.5; `speedBoards` of a small layout with a `limit: 4.5` run gives a board of 10 mph at its start. In `tests/thornfield.test.mjs`:

```js
test('the engine shed is a through shed with room round it', () => {
  const net = compile(layout), def = shedDef(layout.yard), at = shedPlace(net, def);
  assert.equal(at.through, true);
  assert.deepEqual([def.stalls, def.open, def.road, def.roofFrom, def.look], [11, 2, 130, 8, 'works']);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
  assert.deepEqual(fouling(net, pose), []);
  // No track but the two shed roads within 22 m of the table's middle, none within 5.5 m of the
  // building (the roofed roads' sector out to the back wall), none within 2.3 m of an open road.
  /* sample every segment each metre with pose(); the two runs from shedIn and shedOut are the only ones excused, and only from the 22 m rule */
  for (const s of [at.arrive.seg, at.depart.seg]) assert.equal(s.limit, 4.5);
});
test('the loop without a shed', () => {
  // ?yard=off: each road is a dead end at its TTE piece, as before.
  const net = compile(layout);
  assert.equal(net.tableEnds.length >= 2, true);
  for (const l of ['shedArr', 'shedDep']) assert.equal(net.labels[l].paths.b[0].ends[1].length, 0);
});
```

- [ ] **Step 2:** Run `node --test tests/thornfield.test.mjs tests/limits.test.mjs`. Expected: FAIL (`through` is false; `limit` undefined).
- [ ] **Step 3:** Add the run key `limit` in `src/layout.js` and `src/limits.js`.
- [ ] **Step 4:** In `trunkRun`, change `S16*6 SW104L:shedIn S16*14 SW104R@straight:shedOut S16*2` to `SW104L:shedIn S16*22 SW104R@straight:shedOut` (same length; nothing fitted moves). Replace the two shed runs with the loop, each `limit: 4.5`. Known to fit, in studs from each toe: `R104A` + `R104` (45 degrees with the points), a cut straight of about 24 (work it out: the `TTE` end must be exactly 48 from the midpoint between the two toes, 216 along the line from each), four `R104` back the other way, `TTE`. That puts the table 77.8 studs (22.3 m) from the south line. A tighter curve back is allowed if it gives more room (spec, section 2); the table may be no nearer than 22 m.
- [ ] **Step 5:** Set `yard` as in Interfaces. Rebuild the pack with its generator. Run `LINE_DRAFT` checks if the generator prints any, then `node --test tests/thornfield.test.mjs tests/limits.test.mjs`, `node tools/check-layout.mjs scene-thornfield`, `node tools/check-signals.mjs`, `node tools/run-world.mjs scene-thornfield 3000`. Expected: tests PASS; no open ends or fouling; no post within 2.3 m; no clash.
- [ ] **Step 6:** `PORT=8124 tools/shot.sh shed-plan 'scene=scene-thornfield&cam=free&at=<above the shed>'` (see `docs/agents/urls.md` for standing the camera) and look: the loop, the table in it, eleven roads on the far side from the south line, nothing through a hedge, path, prop or the north line. Scenery or a footpath in the way is moved in the scene generator, in this task.
- [ ] **Step 7:** By `tools/page-eval.sh` with `scene=scene-thornfield`: `game.run(3000)`; expect `game.clashes` empty and at least two engines off shed and home (as `docs/agents/track.md` records for the old shed). The shed's own engines must work the new geometry before the through working is added.
- [ ] **Step 8:** Update `docs/agents/track.md` (the shed's roads, the loop, `limit`). Commit: `Thornfield: the engine shed stands in a loop off the south line, the turntable in the middle of it, eleven roads; a run may post its own speed limit`.

---

### Task 3: The through working

**Files:**
- Modify: `src/yard.js`, `src/main.js:215` (hooks), and `src/train.js` / `src/signals.js` only as far as the table needs to be a section a train can be refused
- Create: `tools/shed-checks/cross.js`, `held.js`, `held-long.js`, `stand.js`, `pit.js`, `call.js`, `let-go.js`, `home-behind.js`
- Modify: `docs/agents/known-gaps.md`, `docs/agents/track.md`, the header of `src/yard.js`

**Interfaces:**
- Consumes: `at.through` from Task 1; Thornfield's loop from Task 2.
- Produces, on the object `buildYard` returns:
  - `through` (boolean); `lined` (boolean: the table is on the through line, with nothing of the shed's on it and not turning); `held` (the train the table is held for, or `null`).
  - `hooks.trains()` → the game's trains, so the shed can see one on the road on shed. `hooks.wreck(train)` is not needed: a train in the pit is derailed with `train.derail(side)` and `train.derailed.into = 'the turntable pit'`.
- Rules (spec, section 3), each of which a scenario below proves:
  1. With no job, the table swings to the through line and rests there.
  2. While `lined`, the table's segment is joined to both `TTE` ends (their `ends` lists), so `_extend` in `src/train.js:597` routes over it; it is cut out before the table turns.
  3. The table is a section of its own. It is refused (a red ground disc at the end of the road on shed; `_blocker` something with `name: 'the turntable'` so the desk's line reads sensibly) whenever it is not `lined` or is `held` for another train.
  4. `held` is set when a train that is not the shed's is given the table's section, and cleared when its tail is 3 m past the pit's far edge. While `held` the shed starts no job; an engine waiting says `waiting for the turntable: a train is crossing`.
  5. A train (not the shed's) with the road on shed in its route makes the shed finish the job it has begun, start no other, and swing to the through line.
  6. A train passing the disc at danger (`train.danger`) whose front reaches the end of the road on shed while the table is not `lined` is derailed into the pit. The shed starts no job while a wreck lies within `TABLE_R + 3` of the table's middle.
  7. The shed's own engines are taken exactly as today (front on the table: `settle`). A train the shed does not own is never taken.
  8. The auto-driver sends nothing but an engine going on shed up the road on shed by itself (as today: check `dead` and `toShed` in `src/layout.js:229-258` still say so now that the road can lead on; if joining the table makes `shedIn` look like a through route to the auto-driver, keep it marked as today).

- [ ] **Step 1: Write the scenario scripts** (they fail now). Each is a script for `tools/page-eval.sh 'scene=scene-thornfield&trains=2' tools/shed-checks/<name>.js` that returns an object with `ok` and what it saw. They share a helper at the top of each file to put the player's train (with wagons) on the south line short of `shedIn`, throw `shedIn` for the branch, and drive at 4 m/s. Expected results:
  - `cross.js`: table at rest → the train is over the table and on the south line beyond `shedOut` within 400 s; `game.clashes` empty; nothing derailed; the table's angle never changed while `yard.held`.
  - `held.js`: `yard.hurry()` and run until `yard.job` is at step `out`, then send the train → it stops short of the pit with a red disc, the job finishes, `yard.lined` becomes true, the train crosses.
  - `held-long.js`: as `held.js` with a train longer than the loop (12 wagons) and a second train following on the south line → the second is held behind, no clash, both get away.
  - `stand.js`: stop the train on the table for 60 s → `yard.job` stays `null`, `yard.held` is the train.
  - `pit.js`: table turned away and kept so (a job in progress), `train.passDanger()` → `train.derailed.into === 'the turntable pit'`; the shed starts no job until the crane has cleared it; afterwards an engine is turned out normally.
  - `call.js`: `yard.call(engine)` while the train is on the loop → the engine's status has `a train is crossing`, and it leaves after the train is clear.
  - `let-go.js`: on the loop, give the train to the auto-driver → it crosses and runs away down the south line.
  - `home-behind.js`: an engine coming home behind a crossing train → held behind it, then settled on a road; `yard.table.engine` never set while `yard.held`.
- [ ] **Step 2:** Run each. Expected: every one returns `ok: false` (the table is not part of the line).
- [ ] **Step 3:** Implement rules 1 to 8 in `src/yard.js`, with the least change to `src/train.js` and `src/signals.js` that makes the table a section (look at how `buildBlocks` makes a block at `src/signals.js:76` and how a train asks for one at `src/train.js:776-813`; the shed's roads are passed to `buildSignals` as `others` at `src/main.js:373`).
- [ ] **Step 4:** Run all eight scripts, then `game.run(3000)` once more as in Task 2 Step 7. Expected: `ok: true` from each; no clash; engines off shed and home.
- [ ] **Step 5:** `npm test`, `PORT=8124 tools/baseline.sh check`. Expected: PASS.
- [ ] **Step 6:** Stills, looked at: a train with wagons on the table (`shed-cross`), and the disc at danger with the table turned away (`shed-disc`).
- [ ] **Step 7:** Update `docs/agents/known-gaps.md` (the through working: what was run by script, that nothing was driven by hand; a long train held at the disc stands on the south line), `docs/agents/track.md`, the header of `src/yard.js`. Commit: `The engine shed's turntable is a through road: a train runs over it when it is lined up, it is held until the train is clear, and passing its disc at danger ends in the pit`.

---

### Task 4: The look

**Files:**
- Modify: `src/yard.js` (drawing for `look: 'works'`; `'plain'` untouched), `src/sky.js` only if the shed's lights need registering there, `docs/agents/daylight.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `shedDef(def).look`, `shedRoads(...)[i].roofed`, `roofFrom`, `road` from Task 1.
- Produces: nothing other tasks use.

What to draw is the spec's section 4, item by item: the pit as a well; arched open doorways with piers; round-headed windows in the back wall; slate roof, a vent and a soot stain over each roofed road; a lantern along the ridge; copings; an inspection pit between the rails of each roofed road; a buffer stop on each open road and an ash pit on one; lamp standards; a coal stage beside the way in and a water tower with a column beside the way out, both on the side away from the south line and 2.3 m clear of every track; a cinder apron; windows, doorways and lamps lit at night the way stations are (`docs/agents/daylight.md`).

- [ ] **Step 1:** Take the "before" stills of Thornfield's shed for comparison: from above, from the ground on the apron side by day, and at night (`docs/agents/urls.md` for the hour).
- [ ] **Step 2:** Draw it. Keep each part a small function in `src/yard.js` (`pit`, `roundhouse`, `openRoads`, `coalStage`, `waterTower`, `apron`, `lights`); if the file passes about 600 lines, move the drawing to `src/shed-look.js` and say so in `AGENTS.md`'s layout table.
- [ ] **Step 3:** Stills, looked at, and fixed until right: above; ground level by day from two sides; night; inside a doorway (an engine under the roof, the inspection pit); a full shed (a `tools/shed-checks/full.js` that stands duplicates on the empty roads with `yard.addEngine`, for the picture only); a train with wagons on the table. Check in them: every engine wholly visible from the apron side, no wall or roof through an engine's chimney, nothing standing on a track, the coal stage and tower clear of the loop.
- [ ] **Step 4:** A quick cost check: `?hide=yard` against not, frame time or draw calls as `docs/agents/checking.md` measures them; the shed should not be the dearest thing in the scene.
- [ ] **Step 5:** `npm test`, `PORT=8124 tools/baseline.sh check` (PASS: the first world still has `'plain'`), rerun `tools/shed-checks/cross.js` and `game.run(3000)` (the buildings must not have moved a road).
- [ ] **Step 6:** Update `docs/agents/daylight.md` (the shed's lights) and `docs/agents/known-gaps.md` (whether the pit is truly sunk; what was seen only in stills). Commit: `Thornfield's engine shed looks like one: a roundhouse with a full-depth roof, open roads, a coal stage, a water tower, and lights at night`.

---

### Task 5: Tell the player, tidy, and the whole check

**Files:**
- Modify: `src/changelog.js`, `AGENTS.md` (the layout table: `src/shed.js`, and the tests list), `docs/agents/track.md`, `docs/agents/known-gaps.md`, `src/layout.js:22-24`

- [ ] **Step 1:** Add one changelog entry with a higher `v`: one line, a summary (`memory/changelog-is-a-summary.md`). `node --test tests/changelog.test.mjs tests/agents-doc.test.mjs`. Expected: PASS (`AGENTS.md` stays under 30,000 bytes).
- [ ] **Step 2:** Read the spec's "Checks that show it is done" and run every one afresh: `npm run test:all`, `node tools/check-layout.mjs scene-thornfield`, `node tools/check-signals.mjs`, `node tools/run-world.mjs scene-thornfield 3000`, all of `tools/shed-checks/`, `PORT=8124 tools/baseline.sh check`. Record the results in `docs/agents/known-gaps.md` as the other entries do.
- [ ] **Step 3:** Fetch the main checkout's newest commits; if the Thornfield line changed, rebase, rebuild the pack and rerun Step 2.
- [ ] **Step 4:** Commit: `The player is told of the new shed; the docs agree with the engine`. Merge to `master` locally (no push).
