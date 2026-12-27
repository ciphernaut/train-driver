# Narrow Gauge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Track may carry standard gauge, narrow gauge or both (four rails, one centre line); a vehicle runs only where there are rails of the gauge it is set to; a few vehicles change gauge at a changer strip; Brass Halcyon is rebuilt as a four-wheeler that changes gauge.

**Architecture:** One new pure module, `src/gauge.js`, holds every rule about gauge (what a segment carries, what a vehicle can be set to, what a changer does). The layout compiler stamps a gauge on segments from a run flag; the train asks `gauge.js` before extending its path, so track without its rails is a dead end to it; the drawing code draws the rails each segment carries. Standard gauge is the absence of any mark, so a layout that says nothing compiles and runs exactly as now.

**Tech Stack:** three.js, plain ES modules, no build step. Tests: `node --test tests/*.test.mjs`. Packs: `generators/pack.mjs`, Astra (a Paseo agent on `codex/gpt-6.3-astra`) for the Halcyon rebuild.

**Spec:** `docs/superpowers/specs/2026-12-27-narrow-gauge-design.md` (approved by the user 2026-12-27). Read it, and `AGENTS.md`, `docs/agents/track.md`, `docs/agents/engines.md` and `docs/agents/checking.md`, before starting.

## Global Constraints

- Standard gauge is 5 studs, 1.435 m; narrow gauge is 3 studs, **0.861 m**. Both share one centre line. No sideways offset anywhere.
- A layout that names no gauge compiles, draws and drives exactly as before: no segment gains a `gauge` or `changer` property, and `PORT=8124 tools/baseline.sh check` passes.
- No narrow track is added to `scene-ashby-vale`, `scene-steelworks` or `scene-thornfield`.
- Narrow track is unsignalled: one section, as `old` track is.
- Generated packs are rebuilt by running their generator; never hand-edit a `model.glb`. The Halcyon rebuild is Astra's.
- `generators/INSTRUCTIONS.md` and the engine change in the same commit whenever the pack contract changes.
- A new limit or unchecked thing goes in `docs/agents/known-gaps.md` in the same commit; new detail about track goes in `docs/agents/track.md`; `AGENTS.md` stays under 30,000 bytes.
- Commit locally after each task; never push. Python through `uv` only; scratch files under `scratch/`.
- Stills are looked at before a visual change is called working; say when motion has not been watched.

## Review Focus

1. A driven standard train whose points lever is thrown towards a narrow-only leg: it is brought to a stand as at buffers, and comes off only by the existing rule (over 4 m/s). Test in Task 3.
2. A train stopped half-way over the changer and backed out: every vehicle ends set to the gauge of the side it leaves by. Test in Task 4.
3. A train of changing and non-changing vehicles crossing a changer that leads to four-rail track: the non-changers go on untouched at any speed; only the changers change. Test in Task 4.
4. A vehicle stood on track it has no rails for (a layout's `trains`, `find` or `standing` entry, or a spare put on shed): refused with an error that names the vehicle and the label, not placed. Test in Task 3.
5. `recover()` on a train that came off on the changer or on four-rail track: every vehicle is back on a gauge the segment under it carries. Test in Task 4.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/gauge.js` (new) | Every gauge rule. Pure: no three.js, no DOM |
| `src/pieces.js` | The new pieces: `CH16`, `NR36L/R`, `NSW36L/R`; a piece may be `narrowOnly` |
| `src/layout.js` | Run flag `gauge`, layout key `legGauge`, `seg.gauge`, `seg.changer`, `net.faults` |
| `tools/check-layout.mjs` | Prints `net.faults` and fails on any |
| `src/train.js` | Each vehicle's `can` and `gauge`; path extension asks `gauge.js`; the change at the strip; sliding parts |
| `src/main.js` | The breakdown crane leaves alone a train it cannot reach |
| `src/world.js` | Rails and sleepers for each gauge; rail stops where a gauge ends; the changer strip; mixed points |
| `src/map.js` | Narrow-only line drawn thinner |
| `src/tunnel.js` | The narrow-only bore |
| `generators/pack.mjs`, `generators/INSTRUCTIONS.md` | Schema 1.5.0: a vehicle that changes gauge |
| `generators/narrow-test-line.mjs` (new) | The test line's layout. Pure; the tests import it |
| `generators/scene-narrow-test.mjs` (new) | Makes `packs/scene-narrow-test/`, a scene not in `src/worlds.js` |
| `generators/train-loco-gyro.mjs` | Halcyon rebuilt (Astra) |
| `tests/gauge.test.mjs` (new) | Rules, layout, routing, the changer |

---

### Task 1: The gauge rules and the layout's gauge

**Files:**
- Create: `src/gauge.js`, `tests/gauge.test.mjs`
- Modify: `src/layout.js` (run flags near line 191 to 206; the format comment at the top), `src/pieces.js`

**Interfaces:**
- Produces, in `src/gauge.js`:
  - `GAUGE_M = { standard: 1.435, narrow: 0.861 }`, `SLIDE_M = 0.287` (how far each wheel moves in).
  - `runGauge(value)` → `undefined | 'narrow' | 'both'`; takes `undefined`, `'standard'`, `'narrow'`, `'both'`; throws `Error('gauge: …')` on anything else.
  - `gaugesOf(seg)` → `['standard']`, `['narrow']` or `['standard', 'narrow']`, from `seg.gauge` (absent means standard).
  - `carries(seg, g)` → boolean.
- Produces, on segments: `seg.gauge` (`'narrow'` or `'both'`; never set for standard) and `seg.changer` (`true` on a `CH16` segment only). A `CH16` segment always carries both; its end 0 (port `a`) is its **standard side** and end 1 (port `b`) its **narrow side**.
- Produces, in the layout format: a run's `gauge: 'narrow' | 'both'`, and `legGauge: { 'label.straight' | 'label.branch': 'standard' | 'narrow' | 'both' }`, which sets one leg of labelled points apart from its run.
- Produces, in `src/pieces.js`: `CH16` (kind `'changer'`, a straight 16 studs long), `NR36L`, `NR36R` (curve, radius 36 studs, 22.5 degrees), `NSW36L`, `NSW36R` (points: straight 32 studs, diverging radius 36, 22.5 degrees), the last four with `narrowOnly: true`. All `invented: true` until a maker's dimensions are found; say so in the file's comment with the Trixbrix source from the spec.
- Produces: `net.faults`, an array of strings, empty when all is well.
- Two departures from the spec's wording, both within its sense: narrow straights need no pieces of their own (a piece's shape does not depend on gauge, so `S16`, `S8` and `S4` serve in a narrow run); and "a gauge's rails ending with neither a buffer nor a changer" cannot arise, because Task 5 draws a rail stop wherever a gauge ends, so there is no such fault to report.

- [ ] **Step 1: Write the failing tests** in `tests/gauge.test.mjs`:

```js
test('a run says its gauge; none means standard and marks nothing', () => {
  const net = compile({ runs: [{ pieces: 'BUF@b S16*4:a' }, { from: 'a.b', gauge: 'both', pieces: 'CH16:ch S16*4:four' },
    { from: 'four.b', gauge: 'narrow', pieces: 'NR36L*2 S16*2 BUF' }], stops: [] });
  const of = g => net.segments.filter(s => s.gauge === g).length;
  assert.ok(of('both') >= 5 && of('narrow') >= 5);
  assert.deepEqual(gaugesOf(net.segments[1]), ['standard']);
  assert.equal('gauge' in net.segments[1], false);
  assert.equal(net.segments.filter(s => s.changer).length, 1);
  assert.deepEqual(net.faults, []);
});
test('runGauge refuses nonsense', () => assert.throws(() => runGauge('wide'), /gauge/));
test('a narrow-only piece in a run that carries standard is a fault', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 NR36L BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /NR36L/);
});
test('a changer must have standard on its a side and narrow on its b side', () => {
  const net = compile({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*4 CH16 S16*4 BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /changer/);
});
test('legGauge sets one leg of points apart', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 SW104L:fork S16*4 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*4 BUF' }], legGauge: { 'fork.branch': 'narrow' }, stops: [] });
  const leg = net.segments.find(s => s.sw && s.leg === 'branch');
  assert.equal(leg.gauge, 'narrow');
});
test('no existing layout gains a gauge', async () => {
  for (const id of ['default', 'scene-ashby-vale', 'scene-steelworks', 'scene-thornfield']) {
    const net = compile(await sceneLayout(id));     // tools/scene-layout.mjs, as tools/check-layout.mjs calls it
    assert.equal(net.segments.some(s => 'gauge' in s || 'changer' in s), false, id);
    assert.deepEqual(net.faults, [], id);
  }
});
```

  Adjust the pieces strings only as far as the compiler's own rules need (labels on repeated pieces, how a run starts from a label); keep every assertion.

- [ ] **Step 2: Run them.** `node --test tests/gauge.test.mjs`. Expected: FAIL, `src/gauge.js` not found.
- [ ] **Step 3: Implement.** `src/gauge.js` as above. In `src/layout.js`, stamp `seg.gauge` from `runGauge(run.gauge)` beside the `old`, `bank` and `limit` flags; apply `legGauge` after the runs; set `seg.changer` for `CH16`; fill `net.faults` with (a) each `narrowOnly` piece on a segment that carries standard, naming the piece, and (b) each changer whose end-0 neighbour does not carry standard or whose end-1 neighbour does not carry narrow, with the word "changer". Add the pieces. Document `gauge` and `legGauge` in the format comment at the top of `src/layout.js`.
- [ ] **Step 4: Run all tests.** `npm test`. Expected: PASS, with no change in any other test.
- [ ] **Step 5: Commit.** `git commit -m "Gauge: a run of track says its gauge (standard, narrow or both); the changer and the narrow pieces; faults the layout check can report"`

### Task 2: The layout check

**Files:**
- Modify: `tools/check-layout.mjs`, `docs/agents/track.md`, `AGENTS.md` (the Layout table: `src/gauge.js`)
- Test: `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `net.faults` (Task 1).

- [ ] **Step 1: Write the failing test:** run `tools/check-layout.mjs` as a child process on a layout file with a fault and assert exit code 1 and the fault's text on its output; and on the test line of Task 5 once it exists (add that assertion in Task 5). If the tool takes only a scene id today, give it a second form, a path to a module that exports `layout`, and test that form.
- [ ] **Step 2: Run it.** Expected: FAIL (exit code 0).
- [ ] **Step 3: Implement:** print each fault and exit 1 on any, beside the open ends, near misses and fouling it reports now.
- [ ] **Step 4: Run.** `npm test`, then `node tools/check-layout.mjs`, and with `scene-steelworks` and `scene-thornfield`. Expected: PASS and no fault in any.
- [ ] **Step 5: Document and commit.** A short section "Gauge" in `docs/agents/track.md`: the run flag, `legGauge`, the pieces, what a fault is. One row in the `AGENTS.md` table for `src/gauge.js`. `git commit -m "check-layout fails on a gauge fault; gauge in the track notes"`

### Task 3: A train keeps to its own rails

**Files:**
- Modify: `src/gauge.js`, `src/train.js` (`buildPackVehicle` near line 177; `_extend` near line 661; `place`; `join` near line 464), `tools/run-world.mjs` (its stand-in vehicles carry the manifest, so nothing may be needed: check)
- Test: `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `gaugesOf`, `carries` (Task 1).
- Produces, in `src/gauge.js`:
  - `canSet(meta)` → the gauges a vehicle's manifest allows, as names: from `meta.train.gaugesM` (a list of the two figures in `GAUGE_M`) when present, else `['standard']`.
  - `setFor(can, seg)` → the gauge a vehicle is set to when stood on `seg`: `'standard'` if it can be and the segment carries it, else `'narrow'` if it can be and the segment carries it, else `null`.
  - `across(set, can, seg, dir)` → the gauge after crossing `seg` in `dir` (+1: end 0 to end 1). On a changer, for a vehicle that can be both: `'narrow'` when `dir > 0`, `'standard'` when `dir < 0`. Otherwise `set`.
- Produces, on each vehicle: `v.userData.can` (array) and `v.userData.gauge` (`'standard'` or `'narrow'`), set by `place`.
- Produces, on `Train`: getter `changes` (true if any vehicle can be set to both); `fits(seg, sets)` where `sets` is one gauge a vehicle, in order (default: as each is set now).
- Behaviour: `_extend` drops every connection whose segment does not fit the train as its vehicles **will be set on arriving there** (carry each vehicle's gauge forward with `across` over the segments already on the path). This applies before `_pick`, and to a single connection too (`_pick` returns a lone connection unfiltered today). With no connection left the path ends, and the train meets it as it meets buffers now.
- Behaviour: `place` throws `Error` naming the vehicle's pack id and the place when `setFor` gives `null` for any vehicle.

- [ ] **Step 1: Write the failing tests.** Build the track and trains as `tests/breakdown.test.mjs` does (a `Train` of `buildPackVehicle` stand-ins on a compiled layout, `unsignalled = true`). A stand-in that changes gauge has `train: { lengthM: 6, gaugesM: [1.435, 0.861] }`; a narrow-only one `gaugesM: [0.861]`.

```js
const LINE = { runs: [{ pieces: 'BUF@b S16*8:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch S16*6 SW104L:fork S16*4 BUF' },
  { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*8:deep BUF' }], legGauge: { 'fork.branch': 'narrow' }, stops: [] };
test('canSet, setFor, across', () => {
  assert.deepEqual(canSet({ train: {} }), ['standard']);
  assert.deepEqual(canSet({ train: { gaugesM: [1.435, 0.861] } }), ['standard', 'narrow']);
  assert.equal(setFor(['standard'], { gauge: 'narrow' }), null);
  assert.equal(setFor(['standard', 'narrow'], { gauge: 'both' }), 'standard');
  assert.equal(across('standard', ['standard', 'narrow'], { changer: true, gauge: 'both' }, 1), 'narrow');
  assert.equal(across('narrow', ['standard', 'narrow'], { changer: true, gauge: 'both' }, -1), 'standard');
  assert.equal(across('standard', ['standard'], { changer: true, gauge: 'both' }, 1), 'standard');
});
test('a standard train with the lever thrown to the narrow leg stops as at buffers', () => {
  // points 'fork' set by hand to 'branch'; a standard stand-in driven at 2 m/s towards them
  // → it comes to a stand short of the narrow leg, speed 0, not derailed, never on a segment with gauge 'narrow'
});
test('the same at 6 m/s comes off, by the rule for buffers', () => { /* derailed is set */ });
test('the auto-driver never takes a leg its train has no rails for', () => { /* points left to themselves: runs to the BUF of the straight leg */ });
test('a vehicle is not stood where it has no rails', () => {
  assert.throws(() => standardTrain.place(locate(track, 'deep', 10)), /deep|rails/);
});
test('two gauges coupled on four-rail track are held to track with both', () => {
  // a narrow-only stand-in and a standard one, joined on the four-rail road: fits() is true there,
  // false on 'std' and on 'deep'; driven either way the train stops at the end of the four rails
});
```

  Write the bodies in the manner of `tests/breakdown.test.mjs`; the comments say what each asserts.

- [ ] **Step 2: Run.** Expected: FAIL (`canSet` not exported).
- [ ] **Step 3: Implement** as the Interfaces block says.
- [ ] **Step 4: Run.** `npm test`; `node tools/run-world.mjs default 120` and `node tools/run-world.mjs scene-thornfield 120`: no clash or derailment that was not there before (compare with a run on the commit before).
- [ ] **Step 5: Commit.** `git commit -m "A train keeps to rails of its own gauge: track without them is a dead end to it, and it is not stood there"`

### Task 4: The changer

**Files:**
- Modify: `src/gauge.js`, `src/train.js` (`update` near line 1329; `_limit` near line 955; `_tooFast` near line 1031; `recover`), `src/main.js` (`breakdown`, near line 703), `docs/agents/known-gaps.md`
- Test: `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `across`, `setFor`, `carries`; `Train.changes`.
- Produces, in `src/gauge.js`: `CHANGER_MAX = 15 / 3.6` (over this a changing vehicle comes off), `CHANGER_AUTO = 8 / 3.6` (the auto-driver's speed over it), `slideAt(set, along)` → 0 (standard) to 1 (narrow): how far a wheel has slid, given the gauge its vehicle is going to and how far along the strip (0 to 1, from the side it came in by) that axle is.
- Produces, on each vehicle: `v.userData.slide`, a number 0 to 1 for the vehicle as a whole (its middle's place on the strip), which Task 6 reads to move wheels; exact per-axle timing is Task 6's.
- Behaviour:
  - A vehicle that can be both gauges takes the gauge `across` gives when its middle passes the middle of a changer segment, either way.
  - While any part of such a vehicle is on the strip and the train's speed is over `CHANGER_MAX`, the train comes off: `derail(±1)` with no `accident` (the small kind). Nothing happens if `accidents` is off.
  - A vehicle that cannot change is never touched by the strip, at any speed.
  - The auto-driver holds a train with `changes` true to `CHANGER_AUTO` over a changer segment, braking ahead for it as it does for any limited segment. A train with `changes` false is not slowed.
  - `recover()` leaves every vehicle set to a gauge the segment under it carries (`setFor`, keeping the present gauge when the segment carries it).
  - The breakdown crane's queue leaves out a derailed train lying on a segment that does not carry standard gauge.

- [ ] **Step 1: Write the failing tests** on `LINE` of Task 3:

```js
test('over the strip towards the narrow side: set to narrow; back again: standard', () => { /* a changing stand-in driven at 2 m/s from 'std' past 'ch': gauge 'narrow'; reversed back over: 'standard' */ });
test('stopped half-way and backed out, it is as it came', () => { /* stop with its middle 1 m on to the strip, reverse out: 'standard' */ });
test('over 15 km/h a changing vehicle comes off there, and it is the small kind', () => { /* 5 m/s: derailed.minor === true, on the changer */ });
test('at 15 km/h and under it passes', () => { /* 4 m/s: not derailed, narrow beyond */ });
test('a vehicle that cannot change crosses at any speed, untouched', () => { /* standard stand-in at 12 m/s over 'ch' on to the four rails: not derailed, 'standard' */ });
test('a mixed train: only the changers change', () => { /* standard + changing, joined: after the strip gauges are ['standard', 'narrow'] */ });
test('the auto-driver crosses at 8 km/h with a changer aboard, and is not slowed without', () => { /* max speed while on 'ch' <= CHANGER_AUTO + 0.2 with; > 3 m/s without */ });
test('put back on the rails, every vehicle has rails under it', () => { /* derail on the strip, recover(): carries(segUnder(v), v.userData.gauge) for all */ });
test('the crane is not sent to a train on narrow-only track', () => { /* the queue function in main.js, pulled out so it can be called: a train derailed on 'deep' is not in it */ });
```

  If `breakdown`'s queue cannot be reached from a test, move the test of who is in the queue into a small exported pure function and call that from `main.js`.

- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** as the Interfaces block says.
- [ ] **Step 4: Run.** `npm test`.
- [ ] **Step 5: Known gaps and commit.** In `docs/agents/known-gaps.md`: the crane does not go on narrow track; a train off the rails there is the player's to put back. `git commit -m "The gauge changer: a vehicle that can changes gauge crossing it, slowly; too fast and it comes off"`

### Task 5: Drawing it, and a line to see it on

**Files:**
- Create: `generators/narrow-test-line.mjs`, `generators/scene-narrow-test.mjs`, `packs/scene-narrow-test/` (generated)
- Modify: `src/world.js` (`buildTrackMesh` from line 116; buffers near line 148; `updatePoints` near line 339), `src/map.js` (line 87), `docs/agents/urls.md`, `docs/agents/track.md`
- Test: `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `gaugesOf`, `GAUGE_M`; `seg.changer`.
- Produces: `layout` exported from `generators/narrow-test-line.mjs`: a standard road from buffers (label `std`, at least 60 m); a changer (`ch`); a four-rail road (`four`, at least 60 m) with standard points (`fork`) whose straight leg ends at buffers on four rails and whose branch (`legGauge` narrow) leads to a narrow road with `NR36` curves through at least 90 degrees, narrow points `NSW36` and two buffered ends (`deep`, `spur`); `trains: [{ name: 'Brass Halcyon', service: 'light', locos: ['train-loco-gyro'], rake: [], at: 'std' }]`. Laid at an odd heading, not square (`memory/odd-angles.md`).
- Produces: scene pack `scene-narrow-test`, opened with `?scene=scene-narrow-test`, in no list in `src/worlds.js`. Follow `generators/scene-steelworks.mjs`, which calls `save` directly; plain grass, no scenery.
- Drawing rules:
  - Rails: one pair for each gauge in `gaugesOf(seg)`, each at `GAUGE_M[g] / 2` from the centre.
  - Sleepers: as now where standard is carried; on narrow-only track 1.7 m long (real look) or 6 studs (brick look).
  - Where a gauge is carried on one side of a join and not on the other, and the join is not a changer's: a low rail stop on each of the two rails that end, no higher than 0.15 m above the rail, so the other gauge's vehicles pass over or between. A `BUF` piece draws its posts for the widest gauge its segment carries.
  - The changer: both pairs of rails run through; converging guide rails between them and a check rail each side, in a darker steel, so it reads as a machine from the side view.
  - Points: each leg drawn with the rails it carries; blades for each gauge the toe carries. Where rails of different gauges cross inside mixed points they may simply cross.
  - A speed board stands beside each end of a changer, drawn as the line's speed boards are (`speedBoards` in `src/limits.js`, drawn in `src/signals.js`), reading 10 km/h (5 on a board in mph): the one cue the player has. It limits nothing by itself: no `limit` is put on the segment, since that would slow every train.
  - The map: a line whose segment is narrow-only is drawn at 0.6 of the running line's width.
  - A changer segment is skipped by nothing else: ballast, ground and fences treat it as plain track.

- [ ] **Step 1: Write the failing tests:** the test line compiles with no open end, near miss, fouling or fault (`tools/check-layout.mjs generators/narrow-test-line.mjs` exits 0: the assertion left open in Task 2); `packs/scene-narrow-test/manifest.json` exists and `WORLDS` in `src/worlds.js` has no entry with that id; a train left to the auto-driver on the test line for 300 s (`runWorld`, as `tests/run-world.test.mjs` uses it) with a changing stand-in visits `ch` and never derails.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the line, the generator and the drawing. Run `node generators/scene-narrow-test.mjs`.
- [ ] **Step 4: Run** `npm test`.
- [ ] **Step 5: Stills, looked at.** With the dev server on a port of your own (`node serve.mjs 8124`, `PORT=8124`): `tools/shot.sh` of the standard road, the changer from the side, the four-rail road, the mixed points from above, a narrow curve, narrow points and each kind of rail end, in the real look and with `track=brick`; and the map. Name each still and say what it shows. Fix what looks broken at the usual camera distances.
- [ ] **Step 6: Check the old worlds.** `PORT=8124 tools/baseline.sh check`: every item PASS.
- [ ] **Step 7: Document and commit.** `docs/agents/urls.md`: the test line's address. `docs/agents/track.md`: how each gauge is drawn. `git commit -m "Narrow and four-rail track drawn, the changer, rail stops where a gauge ends; a test line to see them on (scene-narrow-test, in no list)"`

### Task 6: A pack that changes gauge (schema 1.5.0)

**Files:**
- Modify: `generators/INSTRUCTIONS.md` ("Kind: train" from line 36, "Wheels and rods" from line 86, "Before you hand back" at line 957), `generators/pack.mjs` (`checkWheelsets` line 239, `pickSchemaVersion` line 291, `save` line 303), `src/train.js` (`buildPackVehicle`; the wheel loop near line 1425), `tests/pack.test.mjs`
- Test: `tests/pack.test.mjs`, `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `v.userData.gauge`, `v.userData.slide`, `slideAt`, `SLIDE_M` (Tasks 3 and 4).
- Produces, in the pack contract (write it into `generators/INSTRUCTIONS.md` in these words' sense):
  - `train.gaugesM: [1.435, 0.861]` says the vehicle changes gauge. `train.gaugeM` stays `1.435`: the model is built at standard gauge.
  - Every `wheelsets[i].node` of such a pack has exactly two children named `<node>_l` (the wheel at +X) and `<node>_r` (the wheel at −X), each holding one wheel's whole mesh; the axle shaft stays in the parent. The engine moves each wheel 0.287 m towards X = 0 for narrow gauge.
  - `train.gaugeParts: [{ node, side: 'l' | 'r', zM }]`: other parts that move in with the wheels (guide wheels and their arms). Each `node` is a direct child of the root; `zM` is where it is along the vehicle, for timing.
  - Such a pack has schema version `1.5.0`. Packs without `gaugesM` keep the version they have, byte for byte.
- Behaviour, in `src/train.js`: each `_l`, `_r` and gauge part is moved from its rest position by `SLIDE_M × slide` towards the centre, where `slide` for that axle or part comes from `slideAt` and its own place along the strip (so the leading axle moves first), and is 0 or 1 away from a strip. The far stand-in (beyond 300 m) need not move.
- Behaviour, in `generators/pack.mjs`: for a pack with `gaugesM`, the checks demand the two children on every wheelset and that each gauge part is a root child; the tyre and below-rail checks hold at the standard position and again with every sliding part moved in by 0.287 m (a tyre then sits where a narrow rail is: |x| from 0.378 to 0.483 in place of 0.665 to 0.77).

- [ ] **Step 1: Write the failing tests:** in `tests/pack.test.mjs`, in the manner of its present tests: a small made-up vehicle with `gaugesM` and split wheels passes and gets `1.5.0`; the same without `_l`/`_r` children fails with a message naming the wheelset; a gauge part that is not a root child fails; an existing pack (the atomic engine's, as the tests already use it) still gets the version it had. In `tests/gauge.test.mjs`: a vehicle built by `buildPackVehicle` from such a model has its `_l` child 0.287 m nearer the centre after crossing the strip towards the narrow side, back at rest after crossing back, and part-way when stopped on the strip.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement** the contract text, the checks and the engine together.
- [ ] **Step 4: Run.** `npm test`. Then rebuild two existing packs with their generators (`node generators/train-loco-atomic.mjs`, `node generators/train-wagon-open.mjs`) and confirm `git status` shows no change: the contract change moved no existing pack.
- [ ] **Step 5: Commit.** `git commit -m "Pack schema 1.5.0: a vehicle that changes gauge (wheels that slide on their axles, and parts that move in with them); the engine and the instructions together"`

### Task 7: Brass Halcyon rebuilt

**Files:**
- Modify (Astra): `generators/train-loco-gyro.mjs`, `packs/train-loco-gyro/` (generated)
- Modify (you): `src/roster.js` (line 111, `wheels`), `src/changelog.js`, `docs/agents/engines.md`, baseline items that show Halcyon

**Interfaces:**
- Consumes: schema 1.5.0 (Task 6); the test line (Task 5).

- [ ] **Step 1: Brief Astra** (a Paseo agent on `codex/gpt-6.3-astra`; see "Generating a new pack" in `AGENTS.md`). The brief says: read `generators/INSTRUCTIONS.md` and follow it exactly; change only `generators/train-loco-gyro.mjs` and re-run it; do not edit `src/`, `tools/`, `assets/`, the helpers' behaviour or any other pack; and:
  - Four wheels on two axles in place of six on three, the axles at `zM` 1.7 and −1.7 (so `restsOnZM` stays `[1.7, -1.7]`); the middle axle, its journals and its cross-beam go.
  - It changes gauge: `gaugesM: [1.435, 0.861]`, each wheel its own `_l` or `_r` child, schema 1.5.0.
  - The four sprung guide wheels (today baked into the fixed body at z = ±2.76, on arms from the 2.2 m beams) become four gauge parts, each a root child holding its wheel and arm, moving in with the running wheels. Whatever of the beams must shorten for that is Astra's to design; nothing may hang outside the narrow rails by more than it hangs outside the standard rails now.
  - The body, flywheel, lantern, arc lamp, seats, shaft and gearbox stay as they are: 7.5 m long, 2.9 m wide, 4.5 m high, `couples: false`.
  - Report every instruction that was ambiguous.
- [ ] **Step 2: Check what comes back.** `node generators/train-loco-gyro.mjs` rebuilds the pack byte for byte twice running; `npm test` passes; `tools/check-alone.sh` passes.
- [ ] **Step 3: Stills, looked at,** on the test line (`?scene=scene-narrow-test`): Halcyon on standard gauge, on narrow gauge, and stopped half-way over the changer (three-quarter and end-on views, so the wheels' and guide wheels' positions can be seen against the rails); on an `NR36` curve from above; after dark with its arc lamp. On each gauge the wheels must sit on the rails. Say that the sliding itself has been seen only in stills.
- [ ] **Step 4: Run it.** A script for `tools/page-eval.sh` on the test line: Halcyon on Auto for 300 s reaches the narrow road and comes back, no derailment, its gauge `'narrow'` on the narrow road and `'standard'` back on `std`.
- [ ] **Step 5: Fix what Astra reported** as ambiguous in `generators/INSTRUCTIONS.md`.
- [ ] **Step 6: Roster, changelog, notes.** `wheels: 'four wheels, four sprung guide wheels'`. One changelog entry (a higher `v`), one line: Brass Halcyon now runs on four wheels. `docs/agents/engines.md`: Halcyon changes gauge.
- [ ] **Step 7: Baseline.** `PORT=8124 tools/baseline.sh check`. Any item that fails only because Halcyon is in the picture is remade as `docs/agents/checking.md` says, and named in the commit message; any other failure is a fault to fix.
- [ ] **Step 8: Commit.** `git commit -m "Brass Halcyon rebuilt on four wheels, changing gauge at a changer (pack by Astra)"`

### Task 8: The narrow bore

**Files:**
- Modify: `src/tunnel.js` (`HALF`, `SPRING`, `CROWN` at lines 9 to 11 and where they are used: the profile near line 50, the lining, the portal slabs near line 104), `generators/scene-narrow-test.mjs` (a hill over part of the narrow road), `docs/agents/track.md`
- Test: `tests/gauge.test.mjs`

**Interfaces:**
- Consumes: `gaugesOf` (Task 1).
- Produces: `boreFor(seg)` exported from `src/tunnel.js` → `{ half, spring, crown }` in metres: `{ 3.2, 4.6, 6.5 }` (today's) for any segment that carries standard gauge, `{ 2.25, 3.4, 5.05 }` for a narrow-only one (4.5 m wide at rail level; 5.05 m is Halcyon's 4.54 m and 0.5 m to spare).

- [ ] **Step 1: Write the failing test:** `boreFor` gives those figures for a standard, a four-rail and a narrow-only segment.
- [ ] **Step 2: Run.** Expected: FAIL.
- [ ] **Step 3: Implement:** the lining and the portals of a stretch use `boreFor` of its segment. The cutting the ground digs (`CUT_FLOOR` in `src/world.js`) stays as it is. Add to the test scene a hill 30 m high over the narrow road, clear of the changer and of every buffer, with an `NR36` curve under it; rebuild the scene pack.
- [ ] **Step 4: Run** `npm test`; `PORT=8124 tools/baseline.sh check`.
- [ ] **Step 5: Stills, looked at:** the narrow portal from outside; from inside with Halcyon on the curve, the camera behind it and ahead of it. Halcyon's body must not pass through the lining. If it does, widen the bore until it does not, say by how much, and record the figure in `docs/agents/track.md` and in the spec's "Open risks".
- [ ] **Step 6: Commit.** `git commit -m "A narrow-only tunnel is bored 4.5 m wide; Halcyon seen through one on a radius-36 curve"`

### Task 9: The whole thing checked

**Files:**
- Modify: `docs/agents/known-gaps.md`, `docs/agents/checking.md`

- [ ] **Step 1: Run everything.** `npm run test:all`; `node tools/check-layout.mjs` for the default and each of the three scenes and the test line; `node tools/check-signals.mjs`; `node tools/run-world.mjs default 300`, `scene-steelworks 300`, `scene-thornfield 300`; `PORT=8124 tools/baseline.sh check`. Expected: all pass; no new clash or derailment.
- [ ] **Step 2: Known gaps,** each a line in `docs/agents/known-gaps.md`: what was seen only in stills (the sliding of wheels, a train crossing the changer); mixed points drawn simply; the radius-36 pieces invented, the maker's dimensions not found; no narrow turntable; no narrow track in any world yet.
- [ ] **Step 3: Checking notes.** `docs/agents/checking.md`: the test line, what to run after changing `src/gauge.js`.
- [ ] **Step 4: Commit.** `git commit -m "Narrow gauge: final checks, known gaps"`
