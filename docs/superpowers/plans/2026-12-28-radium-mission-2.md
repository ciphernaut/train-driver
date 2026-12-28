# Radium Mission 2: Wagons on Plain Track Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The player's train can back on to wagons standing anywhere on plain track and couple them, and set down its last wagons where it stands; wagons a layout stands (or hides) are real ones; and a hidden engine or wagon is found only by a train the player is driving.

**Architecture:** A pure module, `src/couple.js`, holds the rules: what a meeting at each speed is, who may couple, where wagons may be set down, what finds a hidden thing. `src/wagons.js` keeps the cuts of wagons that stand on plain track. A cut is a `Train` with no engine, as `Train.split` makes one; it is in `wagons.cuts`, never in the list of trains. It owns no block: it marks the pieces and the blocks it stands on, and those marks close a section to a train with its own driver (its signal shows red) while a train under the player's hand is let in as if the section were empty. Picking up is `Train.join` at the tail, setting down is `Train.split`, so coupled wagons are part of the train: counted in its length, holding its blocks, changing gauge with it. The yard (`src/shunt.js`) keeps its own way of towing and hands wagons over at its edge.

**Tech Stack:** three.js 0.188, plain ES modules, no build step. Tests: Node's runner, one file at a time under a memory cap. The page: headless Chrome through `tools/page-eval.sh` and `tools/shot.sh`.

**Spec:** `docs/superpowers/specs/2026-12-27-radium-mission-design.md` (approved), of which this is the second of ten plans: `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md` says what this one owns (its requirements 31, 32 and 69, the coupling of 71, and the changelog of 133; the notes and checks of 115 and 118 as they apply). Read both, and `AGENTS.md`, `docs/agents/track.md`, `docs/agents/checking.md` and `docs/agents/known-gaps.md`, before starting any task. Plan 1 has landed before this one starts; this plan's branch is stacked on it.

## Global Constraints

- **Where there are no wagons on plain track, nothing changes.** A world whose layout has no `standing` wagons, with nobody coupling, runs exactly as before: `node tools/run-world.mjs` prints the same for the three worlds as Task 1 recorded, and the baseline passes. The exceptions, all meant: a hard hit in a shunting yard puts the yard's wagons (or its pilot) off the rails with the train, and the yard stands for a minute and a half (Task 8); two trains that meet after a signal passed at danger are judged by their speed (Task 8); a hidden engine is found by a driven train alone (Task 9), which also means that a train followed on Auto no longer finds one and one driven by a script (`game.run`, `?warp=`) does; and, harmless, Set down outside a yard says `nothing is coupled` where it said nothing, and the key list has a new line.
- **The player is told nothing new.** No prompt, marker, arrow or hint. The words this plan shows are the yard's own, already in the game (`Coupled: 2 wagons`, `Too fast to couple: off the road`, `stop first`, `nothing is coupled`), the Couple and Set down buttons the desk already has, and a short reason when wagons cannot be set down where the train stands.
- **Coupling on plain track is at the tail only.** The engine is always `vehicles[0]`.
- **Never run `npm test`, `node --test` or a node script uncapped.** One file: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`. The whole suite: the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`. A script: the same with `node <script>`. Below, "run capped" means this.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`. Never give `assert.ok` a train, a track or a mesh as its message. Two trains, cuts, blocks or pieces of track are compared for being the same one (`assert.equal(a, b)`, or `===` inside `assert.ok`), never as members of a list given to `assert.deepEqual`.
- **Server:** the server for this checkout runs on port 8126, started by the controller. No task starts or stops a server. `PORT=8126` goes before every tool that opens the page (`tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh`, `tools/baseline.sh`). If 8126 does not answer, stop and say so. Those tools share one browser: one call at a time.
- **Baseline** (the end of every task that changes `src/`, but for the first halves of two pairs: Task 3 runs it for Tasks 2 and 3, Task 7 for Tasks 6 and 7, and Tasks 2 and 6 compare the three worlds in its place; a fault of a first half is found one task late): `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1`, read only with `grep -cE '^PASS' scratch/baseline-check.log` (27) and `grep -E '^FAIL' scratch/baseline-check.log` (nothing). About 25 minutes, alone on the browser, nothing in `src/` edited meanwhile. Never re-record `scratch/baseline/`. Every item of it is of the first world with `yard=off&crane=off`, no standing wagons and no train passing a signal at danger, so no task here can change an item unless it has a fault; it is run all the same, because that is how such a fault is found.
- **Stills:** `PORT=8126 tools/shot.sh <name> '<query>'` saves `scratch/shots/<name>.png` and prints the train's state. Every query in this plan names its scene. Open each still with the Read tool and say in the report what is in it. Stills are not motion: say what was not watched moving.
- **Page scripts:** `PORT=8126 tools/page-eval.sh '<query>' <script.js>` runs the file as the body of an async function in the loaded game and prints what it returns. Every script here begins by waiting eight animation frames, and waits eight more after each `game.run(seconds)`, before it reads anything: the desk is redrawn only every sixth frame (`if (frames % 6 === 0) hud();` in `src/main.js`), so after fewer its buttons may be old (`tools/couple-checks/helper.mjs`, Task 4, has `frames()`). Each returns `{ ok, … }`, with `failed: [what]` when `ok` is false.
- `src/couple.js` is pure: it imports only `./gauge.js`; no three.js, no DOM. `src/wagons.js` builds in Node (three.js, no DOM), as `src/shunt.js` does.
- A new limit or unchecked thing goes into `docs/agents/known-gaps.md` in the same commit as the code. A change a player of the three worlds would notice gets its line in `src/changelog.js` in the task that makes it noticeable: one line an area, three lines an entry at most, 70 letters a line at most, no full stop at the end; this plan's lines go into one new entry, whose `v` is one more than the highest there when the first of them is written.
- `AGENTS.md` stays under 30,000 bytes. All this plan's additions to it together stay under 500: Task 1 measures it first, and each task that adds to it says the size after; if Task 1 finds it over 29,500, Task 10's sentence is the shorter one given there (the limit stays). Longer text goes into `docs/agents/track.md` (the new section "Wagons on plain track") and `docs/agents/checking.md`.
- **Line numbers** below are hints, true on 2026-12-28 at d0dce28, and move as tasks land: find each place by the text quoted with it.
- Commit at the end of each task; never push. Python through `uv`; scratch files under `scratch/`.
- No count of tests is stated here as a fact: Task 1 measures it, writes it in `scratch/plan-2/before/figures.txt` with the size of `AGENTS.md`, and what follows is relative to that.
- **Each task stands alone.** It is handed to someone who sees nothing else of this plan, so its first block says the commands, the files and the helpers it needs, though they are said here too.

## Review Focus

1. **Wagons met from their other end, and a wagon set to the narrow gauge.** A cut that faces against the train is coupled all the same, each vehicle staying exactly where it stood; a wagon that can change gauge, stood narrow on four rails, is still narrow when coupled, when hauled on to narrow-only track and when set down again; one hauled over the changer by a standard engine changes and the engine does not; one with no rails where the train's tail is does not couple. Tests in Tasks 2, 4 and 5.
2. **Standing wagons and the timetable.** A train with its own driver never touches standing wagons: it waits at the signal of their section, or 10 m short of them if they are in its own; it runs on when they are taken away. Wagons set down across the end of a section close both. Tests in Tasks 3 and 5. The breakdown crane still reaches a train that came off against wagons: a test in Task 4.
3. **A hard meeting, with accidents on and off, and a train that does not couple.** Above 4 m/s both come off (the wagons too, whose `accidents` is off) and the wagons are back on after 90 s; with `?accidents=off` nothing comes off and they couple; an engine whose pack says `couples: false` buffers up and takes nothing. In a yard the wagons come off too, and are back on after the same 90 s though no pilot works there. Tests in Tasks 4 and 8; `tools/check-alone.sh` in Task 8.
4. **The edge of the yard.** The yard's wagons towed out and set down on the line are the line's; picked up there and taken back into an empty siding they are the yard's again; set down on the yard's lead they are refused and the train is whole again; a cut in tow, ahead of the engine or behind it, stops at standing wagons and couples nothing; a siding with wagons in it takes no more; and a cut too long for the pilot is taken and left alone by it. Tests in Tasks 6 and 7.
5. **A world with no wagons on plain track.** What `tools/run-world.mjs` prints for the three worlds is the same, byte for byte but for its two new keys, at the end of the plan as at its start. Recorded in Task 1, compared at the end of every task after it. (It compares no signal aspects: `runWorld` does not call `updateSignals`; the tests of Task 3 do.) The baseline at the end of every task but 2 and 6.

## One thing the user has not confirmed

Coupling and setting down at the tail only is the roadmap's question 3. It was accepted for the writing of this plan; the user has not answered it. If they say wagons must couple at the front too, Tasks 4 and 5 change (a meeting at the front would have to couple, and `Train.join` would have to put vehicles before `vehicles[0]`, which every part of the game takes for the engine), and so do Plans 4 and 7, whose sidings are laid to be backed into. Nothing else here depends on it.

## File Structure

| File | Responsibility |
|---|---|
| `src/couple.js` (new) | The rules, pure: `MEET` (the figures), `FIND_M`, `meeting`, `canCouple`, `setDownFault`, `comesUpon` |
| `src/wagons.js` (new) | The cuts standing on plain track (`buildWagons`): standing one, the marks it leaves on pieces and blocks, drawing a train up to one, the meeting of a driven train with one, coupling, setting down, the finding of a hidden one, and the meeting of two trains after a signal passed at danger. Exports `under(train)` too, the pieces under a train, which `src/main.js` and `tools/run-world.mjs` had a copy of each |
| `src/train.js` | `spanOf(other)`: where another train lies on this one's route; `_wagonsAhead()`: the auto-driver's sight of standing wagons; `picked`; `derail(out, accident, force)`; a section marked by wagons is a red to the auto-driver; the crane on its errand takes wagons in the wreck's own section for part of the wreck |
| `src/signals.js` | A plain section's signal is red while wagons stand in it and nobody has it set |
| `src/shunt.js` | Reads `MEET`; a yard may have no pilot; `letGo(train)`; takes back wagons picked up on the line; the pilot leaves a cut too long for it alone; a hard hit puts the yard's own off too, and they are righted whether or not it has a pilot |
| `src/yard.js` | An engine off shed with wagons coupled behind it is a train with wagons: not driven home, not taken on shed |
| `src/main.js` | Wiring: `wagons`, `game.wagons`, `game.meetings`, a layout's `standing`, the Couple and Set down buttons and Y, the find step, near and far models for standing wagons; `struck` goes |
| `tools/run-world.mjs` | Stands a layout's `standing` wagons; prints `wagons` and `met` |
| `generators/couple-test-line.mjs` (new), `generators/scene-couple-test.mjs` (new), `packs/scene-couple-test/` (generated) | The coupling test line, and it as a scene in no list of worlds |
| `tests/couple.test.mjs` (new), `tests/wagons.test.mjs` (new), `tests/through.test.mjs` | Tests |
| `tools/couple-checks/helper.mjs`, `couple.js`, `haul.js`, `yard.js`, `danger.js`, `found.js`, `halcyon.js` (new), `tools/shed-checks/picked.js` (new), `tools/card-checks/collection.js` | Page scripts: picking up; hauling over the changer and setting down; the yard's edge; trains meeting; a hidden wagon and a hidden engine found; the shed; and the collection's check, which found its engine by camera |
| `generators/INSTRUCTIONS.md`, `src/layout.js` (its header) | What a layout's `standing`, `find` and `shunt.pilot` say |
| `docs/agents/track.md`, `checking.md`, `urls.md`, `engines.md`, `known-gaps.md`, `AGENTS.md`, `index.html` (the key list), `src/changelog.js` | Notes, the Y key's line, what is new |

The test line is drawn, with its sections, in Task 2, which makes it.

---
### Task 1: The rules, pure

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `src/couple.js`, `tests/couple.test.mjs`
- Modify: `src/shunt.js` (its constants, lines 27 to 31, `const GAP = 0.6;` to `const RIGHTED = 90;`, and where they are used), `src/train.js` (the buffers, line 1611, `const hard = Math.abs(this.speed) > 4 && this.accidents && !this.derailed;`), `docs/agents/track.md`, `AGENTS.md`

**Interfaces:**
- Produces, from `src/couple.js`:
  - `MEET = { gap: 0.6, drawUp: 1.6, easy: 2, bump: 4, near: 30, drawUpS: 40, standOff: 10, righted: 90, tell: 0.3 }`. Metres: `gap` buffers to buffers when coupled, `near` how far off wagons may be for the desk to offer them, `standOff` how far short of standing wagons the auto-driver stops. Metres a second: `drawUp` the pace a train is drawn up at, `easy` the most a quiet coupling is made at, `bump` above which a meeting is an accident, `tell` below which a meeting that couples nothing is not told. Seconds: `drawUpS` how long a draw-up may last, `righted` how long wagons lie off the road.
  - `FIND_M = 40`.
  - `meeting(closing, accidents = true)` → `'couple'` when `Math.abs(closing) <= MEET.easy`; `'jolt'` when it is at most `MEET.bump`, or at any speed when `accidents` is false; else `'accident'`.
  - `canCouple(a, b, seg)` → `''` or why not. `a` and `b` are `{ name, couples, can }`: `couples` false means the pack says so; `can` is the list of gauges the vehicle at the meeting end can be set to (a vehicle's `userData.can`). `seg` is the piece of track under the meeting. Why not is `` `${name} does not couple` `` for the first that does not, else `` `${name} has no rails there` `` for the first with no gauge it can be set to on `seg` (`setFor(can, seg)` in `src/gauge.js` gives `null`).
  - `setDownFault(segs)` → `''` or, for the first piece that will not do: `'not on points'` (`seg.sw`), `'not on the gauge changer'` (`seg.changer`), `'not on a crossing'` (`seg.crossing`), `'not on a turntable'` (`seg.piece` is `'TT96'` or `'yard'`, an engine shed's table). It knows nothing of shunting yards: `src/wagons.js` asks the yard first.
  - `comesUpon(train, places, reachM = FIND_M)` → true only for a train that is not on Auto (`train.auto` false) and not itself hidden (`train.hidden` falsy), some vehicle of which (`train.vehicles[i].position`, `{ x, y, z }`) is nearer than `reachM` in a straight line to one of `places` (`[{ x, y, z }]`). There is no camera in it, and no way to give it one.
- `src/shunt.js` and the buffers in `src/train.js` read their figures from `MEET`, so one rule serves the yard and the line.

The figures are what the yard does today: `GAP` 0.6, the draw-up's 1.6 and its 40 s, `BUMP` 4, the 30 m of `near`, `RIGHTED` 90 (`src/shunt.js`). `easy` is new: the yard's draw-up reaches a hair over 1.6 m/s, so a coupling made by it must count as quiet, and 2 leaves room. `jolt` changes nothing the player sees: it is told apart for the rules that come later (Plan 9: rough driving is not an accident).

- [ ] **Step 1: Measure, and record what the worlds do now.**

```bash
wc -c AGENTS.md
systemd-run --user --scope -q -p MemoryMax=12G -p MemorySwapMax=0 timeout -s KILL 420 npm test 2>&1 | tail -8
mkdir -p scratch/plan-2/before      # (kept for the whole plan: later tasks compare with what is written here, and none of them writes it again)
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 > scratch/plan-2/before/$w.json; echo "$w: $?"; done
```

Write `AGENTS.md`'s size and the number of tests into `scratch/plan-2/before/figures.txt`, one line each (`AGENTS.md <bytes>` and `tests <count>`), and put both in the report, with that all tests pass and that each of the three runs exits 0 (some 10 s each; the output is the same every run, the tool seeds its own chances): later tasks are measured against them. If `AGENTS.md` is over 29,500 bytes already, say so at the top of the report: Task 10's sentence is then the shorter one. If a test fails or a run does not exit 0 before anything is changed, stop and say so.

- [ ] **Step 2: Write the failing tests.** `tests/couple.test.mjs`:

```js
import { test } from 'node:test';
import assert from './assert.mjs';
import { MEET, FIND_M, meeting, canCouple, setDownFault, comesUpon } from '../src/couple.js';

test('a meeting is a coupling, a jolt or an accident by its speed, whichever way it is made', () => {
  assert.deepEqual([0, 1.6, 2, -2].map(v => meeting(v)), ['couple', 'couple', 'couple', 'couple']);
  assert.deepEqual([2.01, 3, 4, -4].map(v => meeting(v)), ['jolt', 'jolt', 'jolt', 'jolt']);
  assert.deepEqual([4.01, 6.7, -9].map(v => meeting(v)), ['accident', 'accident', 'accident']);
});
test('with accidents off no meeting is an accident', () => {
  assert.deepEqual([1, 3, 4.01, 30].map(v => meeting(v, false)), ['couple', 'jolt', 'jolt', 'jolt']);
});
test('the figures are the yard\'s own, and a draw-up is a quiet coupling', () => {
  assert.deepEqual([MEET.gap, MEET.drawUp, MEET.bump, MEET.near, MEET.drawUpS, MEET.righted], [0.6, 1.6, 4, 30, 40, 90]);
  assert.ok(MEET.drawUp < MEET.easy && MEET.easy < MEET.bump && MEET.tell < MEET.drawUp);
  assert.equal(meeting(MEET.drawUp + 0.1), 'couple');
  assert.equal(FIND_M, 40);
});
const STANDARD = {}, FOUR = { gauge: 'both' }, NARROW = { gauge: 'narrow' };
const engine = (name, can = ['standard'], couples) => ({ name, can, couples });
test('who couples: both must couple, and each must have rails where they meet', () => {
  assert.equal(canCouple(engine('Tilly'), engine('wagons'), STANDARD), '');
  assert.equal(canCouple(engine('Gadfly', ['standard'], false), engine('wagons'), STANDARD), 'Gadfly does not couple');
  assert.equal(canCouple(engine('Tilly'), engine('the trolley', ['standard'], false), STANDARD), 'the trolley does not couple');
  // the two gauges couple on four rails, and nowhere else
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), FOUR), '');
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), NARROW), 'Tilly has no rails there');
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), STANDARD), 'tubs has no rails there');
  assert.equal(canCouple(engine('Halcyon', ['standard', 'narrow']), engine('tubs', ['narrow']), NARROW), '');
});
test('where wagons may be set down: anywhere but points, a changer, a crossing or a turntable', () => {
  assert.equal(setDownFault([{ piece: 'S16' }, { piece: 'R104', gauge: 'both' }, { piece: 'S16', yard: true }]), '');
  assert.equal(setDownFault([]), '');
  assert.equal(setDownFault([{ piece: 'S16' }, { piece: 'SW144R', sw: {} }]), 'not on points');
  assert.equal(setDownFault([{ piece: 'CH16', changer: true, gauge: 'both' }]), 'not on the gauge changer');
  assert.equal(setDownFault([{ piece: 'S16', crossing: {} }]), 'not on a crossing');
  assert.equal(setDownFault([{ piece: 'TT96' }]), 'not on a turntable');
  assert.equal(setDownFault([{ piece: 'yard' }]), 'not on a turntable');
});
test('a hidden thing is come upon by a train under the player\'s hand within reach, and by nothing else', () => {
  // (an engine at x and one wagon 20 m further along)
  const at = (x, auto = false, hidden = false) => ({ auto, hidden, vehicles: [{ position: { x, y: 0, z: 0 } }, { position: { x: x + 20, y: 0, z: 0 } }] });
  const place = [{ x: 0, y: 0, z: 0 }];
  assert.equal(comesUpon(at(39.9), place), true);
  assert.equal(comesUpon(at(40.1), place), false);
  assert.equal(comesUpon(at(-59.9), place), true);                      // its wagon is the nearer, at 39.9 m
  assert.equal(comesUpon(at(-60.1), place), false);
  assert.equal(comesUpon({ auto: false, vehicles: [{ position: { x: 30, y: 30, z: 0 } }] }, place), false);   // 42 m off, in a straight line
  assert.equal(comesUpon(at(10, true), place), false);                  // its own driver has it
  assert.equal(comesUpon(at(10, false, 'train-loco-gyro'), place), false);   // it is hidden itself
  assert.equal(comesUpon(at(10), []), false);
  assert.equal(comesUpon(at(15), place, 10), false);
  assert.equal(comesUpon(null, place), false);
  assert.equal(comesUpon.length, 2);                                    // a train and places: nowhere to put a camera
});
```

- [ ] **Step 3: Run it capped; it fails** (`Cannot find module … src/couple.js`).

- [ ] **Step 4: Write `src/couple.js`** to the interfaces above: a header comment that says what it is for and that it is pure, the two constants with a comment on each figure saying where it came from, and the four functions. It imports `setFor` from `./gauge.js` and nothing else.

- [ ] **Step 5: Run it capped; all pass.**

- [ ] **Step 6: The yard and the buffers read `MEET`.** In `src/shunt.js` add `import { MEET } from './couple.js';`, delete `const GAP = 0.6;`, `const BUMP = 4;` and `const RIGHTED = 90;`, and put `MEET.gap`, `MEET.bump` and `MEET.righted` where they were used; in `near` the one `30`, in `if (d > 30 ||`, becomes `MEET.near` (there is no other; the words of `couple`'s refusal stay as they are); in `couple`, `left: 40` becomes `left: MEET.drawUpS`; in `meet`, `Math.abs(P.speed) < 1.6 ? 0.3 : 0` becomes `Math.abs(P.speed) < MEET.drawUp ? 0.3 : 0`. In `src/train.js` add `import { MEET } from './couple.js';` and make the buffers' line `const hard = Math.abs(this.speed) > MEET.bump && this.accidents && !this.derailed;`. Leave the `> 4` of points burst open (some twenty lines below it) alone: that is another rule. No figure changes, so nothing does.

- [ ] **Step 7: Notes.** In `docs/agents/track.md`, after the section "Passing a signal at danger" and before "Semaphores, colour lights and speed boards", begin a section `## Wagons on plain track` with one paragraph: the rules are in `src/couple.js`, pure; the figures (`MEET`) are the yard's own and the yard reads them from there; a meeting is a coupling at 2 m/s or less, a jolt up to 4 m/s, an accident above, and never an accident with `?accidents=off`. Later tasks add to this section. In `AGENTS.md`'s layout table, after the row for `src/shunt.js`, add exactly:

```
| `src/couple.js` | Coupling and meetings, the rules: what a meeting at each speed is, who couples, where wagons may be set down, what finds a hidden thing. Pure |
```

and in the row for `tests/`, after `portraits (the pictures on them)`, add `, couple and wagons (wagons on plain track)`. Say in the report what `wc -c AGENTS.md` gives now.

- [ ] **Step 8: The whole suite, capped.** The count is the one Step 1 wrote and 6 more; all pass. (`tests/agents-doc.test.mjs` is among them.)

- [ ] **Step 9: The yard still couples as it did.** `PORT=8126 tools/check-alone.sh`: every case prints as it did before this task; the one case that failed before, "a hard hit on a cut is an accident as for any train", still fails, and nothing else does (Task 8 settles it). Run it once on the commit before this task if what it printed before is not known.

- [ ] **Step 10: The three worlds run as they did.**

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```

Three lines, each `same`.

- [ ] **Step 11: The baseline.** As above: 27 PASS, no FAIL.

- [ ] **Step 12: Commit.**

```bash
git add src/couple.js tests/couple.test.mjs src/shunt.js src/train.js docs/agents/track.md AGENTS.md
git commit -m "The rules of coupling and of meetings are in one pure module, and the yard and the buffers read their figures from it"
```

---
### Task 2: Wagons that stand on plain track: the test line, the cuts and their marks

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same`:

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- **No baseline and no page in this task.** Nothing in the game uses what it makes until Task 3, whose baseline covers both; the three worlds, compared at the end, stand in its place here. (Said in the plan, so not a step left out.)
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `src/wagons.js`, `generators/couple-test-line.mjs`, `generators/scene-couple-test.mjs`, `packs/scene-couple-test/` (generated), `tests/wagons.test.mjs`
- Modify: `src/train.js` (a new method before `standsOn()` and its comment, line 858, `/** The segments under the train, from its tail to its front. */`), `docs/agents/track.md`, `AGENTS.md`

**Interfaces:**
- Consumes: `setDownFault`, `comesUpon` from `src/couple.js` (Task 1): `setDownFault(segs)` → `''` or why wagons may not stand on these pieces; `comesUpon(train, places, reachM = 40)` → is this train, in the player's hand and not hidden, within reach of one of these places. From `src/gauge.js`, as they are: `blockFor(seg)`, `carries(seg, gauge)`.
- Produces, on `Train` (`src/train.js`):
  - `spanOf(other)` → `{ from, to, same }` or `null`: the stretch of this train's own route (`path`), in its own metres (its front is at `this.s`, its tail at `this.s - this.length`), that `other` stands on, and whether `other` faces the same way along it. `null` when no piece of `other`'s is on this train's route.
- Produces, on the track: a piece that wagons stand on has `seg.wagons`, a `Set` of the cuts; a block has `block.wagons` likewise. Both are absent or empty where none stand. Only `src/wagons.js` writes them.
- Produces, from `src/wagons.js`: `buildWagons(track, { shunt = null, onMeet = null, onFound = null } = {})` → an object with
  - `group`: a `THREE.Group` holding every cut's group; `cuts`: the cuts standing now, an array of `Train`s.
  - `stand(vehicles, loc, { facing = 1, hidden = false, gauge = null, name = 'wagons' } = {})` → the cut: a new `Train` of these vehicles stood with its front at `loc` (as `locate` in `src/layout.js` gives a place), or facing against the way the line is laid there for `facing: -1`; every vehicle that can be set to `gauge` is, if every piece under the cut carries it; then `adopt`. Throws an `Error` whose message begins `wagons cannot stand there:` if `setDownFault` finds a fault with the pieces under it, or if there is a yard (`shunt`) and any of them is the yard's (`seg.yard`); `Train.place` throws `NoRails` by itself where a vehicle has no rails.
  - `adopt(cut, extra = {})` → the cut: takes a `Train` that stands on plain track for one of its own. It sets `{ auto: false, accidents: false, unsignalled: true, service: 'wagons', name: 'wagons', status: 'standing', hidden: false, speed: 0, towedBy: null, ...extra }` on it, adds its group to `group`, calls `cut.update(0)`, sets `status` to `'standing'` again (the update writes a status of its own), marks the pieces and blocks under it and puts it in `cuts`.
  - `release(cut)` → the cut: the marks are taken off and it is taken out of `cuts`. Its group is left where it is (`Train.join` removes it; a caller that throws the cut away removes it).
  - `shown()` → the cuts that are not hidden.
  - `update(dt)`: calls `cut.update(dt)` for each cut that is off the rails (so it falls, lies and is put back) and for no other: a standing cut is not stepped.
  - `meet(dt, trains)`: in this task, only the finding of hidden cuts: for each cut with `hidden` true, if `comesUpon(t, cut.vehicles.map(v => v.position))` for any `t` of `trains`, `cut.hidden = false` and `onFound?.(cut)`. Task 4 gives it the rest.
- Not in this task (Task 3 does it): what the marks do to signals and to a train with its own driver, a layout's `standing`, `game.wagons`, `tools/run-world.mjs`.

**What a cut is.** A `Train` with no engine, as `Train.split` leaves one (`auto: false, accidents: false, unsignalled: true, service: 'wagons'`). `unsignalled` means it asks for no block and holds none (`update` skips `_hold` and `_signals` for it), which is what lets a train stand in the same section and couple to it. In place of a block it has the marks. It is never in `trains`, so `game.clashes` does not count a train buffered up to it.

**What the marks are for** (Task 3 acts on them). For a train with its own driver, a section with wagons in it is to be as good as one another train holds, and its signal red; a train under the player's hand is let in as if the section were empty. In this task the marks are only written and taken off.

**The test line** (found sound by `tools/check-layout.mjs` when this plan was written):

```
├─ start ──────────────── yd ── west ────────── in ── mid ────── east ── stdEnd ─ ch ── four ── fork ── stub ─┤
        ╞══ y1 ─ yardStem ╱          ├─ siding ╱                              (four rails)       ╲ deep ─┤ (narrow)
```

West is on the left, and the line is laid from west to east. The points `yd` and `in` have their toes to the east: the yard and the siding run back west beside the main line, so an engine at `mid` that faces east backs into the siding, and a train coming from the east runs forward into the yard.

Its sections, with `buildBlocks(track, locate(track, 'start'))`: `start` to `yd` 156 m; the points `yd`; `yd` to `in` 276 m (holds `west`); the points `in`; `in` to `fork` 556 m (holds `mid`, `east`, `stdEnd`, `ch`, `four`); the siding 102 m; the points `fork`; the stub 33 m; the narrow road 61 m (holds `deep`); the 14 m between `yd` and the yard. The yard itself holds no blocks. With sections of 200 m at most (`buildBlocks(track, start, [], 200)`), `mid` and `east` are in different sections and the one that holds `east` has a signal of its own.

- [ ] **Step 1: The test line.** `generators/couple-test-line.mjs`, with a header comment saying what each part is for (the main line; the small yard at `yardStem`, two sidings and no pilot, so that wagons can be taken out of a yard and brought back with nothing else moving in it; the siding at `in`, laid to be backed into from `mid`; the changer, four rails, and the narrow road):

```js
export const layout = {
  runs: [
    { at: [0, 0, 27], pieces: 'BUF@b S16*3 S16:start S16*30 SW144L@straight:yd S16*39 S16:west S16*20 SW144R@straight:in S16*24 S16:mid S16*70 S16:east S16*8 S16:stdEnd' },
    { from: 'yd.branch', pieces: 'RS144R S16:yardStem S16*12 SW144L:y1 S16*14 BUF' },
    { from: 'y1.branch', pieces: 'RS144R S16*12 BUF' },
    { from: 'in.branch', pieces: 'RS144L S16*10 S16:siding S16*8 BUF' },
    { from: 'stdEnd.b', gauge: 'both', pieces: 'CH16:ch S16*8 S16:four S16*6 SW104L:fork S16*5 S16:stub S16 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*8 S16:deep S16*4 BUF' },
  ],
  legGauge: { 'fork.branch': 'narrow' },
  shunt: { root: 'yardStem', pilot: false },
  stops: [],
  trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], at: 'mid', alongM: 20, waits: true }],
  standing: [
    { at: 'siding', rake: ['train-wagon-van', 'train-wagon-open'], facing: -1 },
    { at: 'west', rake: ['train-wagon-open'], hidden: true },
  ],
};
```

Run capped `node tools/check-layout.mjs generators/couple-test-line.mjs`: it ends `every end is joined and no track fouls another`, and lists four sets of points (`yd`, `in`, `y1`, `fork`), each `joined at the toe`.

`generators/scene-couple-test.mjs` is `generators/scene-narrow-test.mjs` over again with the id `scene-couple-test`, the name `Coupling test line`, this line, its own `input` sentence, and for land `terrain: { reliefM: 4, grass: '#78a45b', sizeM: [1800, 600] }` with no hills. Run it (`node generators/scene-couple-test.mjs`, capped): it writes `packs/scene-couple-test/manifest.json` and `model.glb`. Run it twice and `git status --short packs/scene-couple-test` shows no change the second time. The scene goes into no list of worlds (`src/worlds.js` is not touched).

- [ ] **Step 2: Write the failing tests.** `tests/wagons.test.mjs` begins with what every later task's tests use too:

```js
import { test } from 'node:test';
import assert from './assert.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import * as THREE from 'three';
import { buildTrack } from '../src/world.js';
import { locate } from '../src/layout.js';
import { buildBlocks, updateSignals } from '../src/signals.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { blockFor, NoRails } from '../src/gauge.js';
import { buildWagons } from '../src/wagons.js';
import { WORLDS } from '../src/worlds.js';
import { layout as LINE } from '../generators/couple-test-line.mjs';

const STD = undefined, NARROW = [0.861], BOTH = [1.435, 0.861];
/** A stand-in vehicle: its length and the gauges it can be set to, nothing to see. */
const stock = (gaugesM, lengthM = 6, more = {}) => buildPackVehicle({ id: `test-${gaugesM ? gaugesM.join('-') : 'std'}-${lengthM}`, kind: 'train', train: { lengthM, ...(gaugesM && { gaugesM }), ...more } }, new THREE.Group());
/** The test line and its blocks (sections `maxLen` metres long at most; 450 if not said), with nothing standing on it. */
function world(maxLen, extra = {}) {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'), [], maxLen);
  const met = [], found = [];
  return { track, met, found, wagons: buildWagons(track, { onMeet: m => met.push(m), onFound: c => found.push(c), ...extra }) };
}
/** A train with its front `alongM` past a label: in the test's hand, or (`auto`) its own driver's; `back`: facing against the way the line is laid. */
function train(track, name, label, alongM, gauges = [STD], { back = false, auto = false } = {}) {
  const t = new Train(track, gauges.map(g => stock(g)), []), loc = locate(track, label, alongM);
  t.auto = auto; t.name = name;
  t.place(back ? { ...loc, dir: -loc.dir } : loc);
  t.update(0);
  return t;
}
/** One step of the game for these trains, in the order src/main.js makes it. */
const step = (w, trains, dt = 0.05) => { for (const t of trains) t.update(dt); w.shunt?.meet(dt, trains); w.wagons.meet(dt, trains); w.wagons.update(dt); updateSignals(w.track, dt); };
const run = (w, trains, seconds) => { for (let i = 0; i < seconds / 0.05; i++) step(w, trains); };
/**
 * Work the regulator to go `way` (1 ahead, -1 back) at about `pace` m/s, until something brings the train to a stand,
 * it comes off, `until()` says so or `seconds` pass; then brake, and ten seconds more.
 */
function creep(w, P, way, pace, { seconds = 200, until = () => false } = {}) {
  P.dir = way; P.brake = 0;
  let moved = false;
  for (let i = 0; i < seconds / 0.05; i++) {
    P.throttle = Math.abs(P.speed) < pace ? 0.5 : 0;
    step(w, [P]);
    if (Math.abs(P.speed) > 0.3) moved = true;
    if (P.derailed || (moved && P.speed === 0) || until()) break;
  }
  P.throttle = 0; P.brake = 1;
  run(w, [P], 10);
  return P;
}
const points = (track, id) => track.switches.find(s => s.id === id);
const blocksOf = t => [...new Set(t.standsOn().map(blockFor))];
const gapBehind = (P, other) => P.s - P.length - P.spanOf(other).to, gapAhead = (P, other) => P.spanOf(other).from - P.s;
const near = (a, b, what, by = 1e-6) => assert.ok(Math.abs(a - b) < by, `${what}: ${a}, not ${b}`);
```

```js
test('the coupling test line is sound, is a scene pack in no list of worlds, and the pack holds it as it is now', () => {
  const check = spawnSync('node', ['tools/check-layout.mjs', 'generators/couple-test-line.mjs'], { encoding: 'utf8', cwd: new URL('..', import.meta.url) });
  assert.equal(check.status, 0, check.stdout + check.stderr);
  assert.match(check.stdout, /every end is joined/);
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-couple-test/manifest.json', import.meta.url), 'utf8'));
  assert.equal(pack.kind, 'scene');
  assert.deepEqual(pack.scene.layout, LINE);
  assert.equal(WORLDS.some(w => w.id === 'scene-couple-test'), false);
});
test('where another train lies on this one\'s route: ahead, behind, facing either way, or not on it at all', () => {
  const { track } = world(), P = train(track, 'P', 'mid', 20);
  const ahead = train(track, 'A', 'mid', 60, [STD, STD]), behind = train(track, 'B', 'mid', -10, [STD], { back: true }), off = train(track, 'S', 'siding', 0);
  near(P.spanOf(ahead).from - P.s, 40 - 12.6, 'the tail of the one ahead');          // two of 6 m and a coupling's 0.6
  near(P.spanOf(ahead).to - P.s, 40, 'its front');
  assert.equal(P.spanOf(ahead).same, true);
  near(P.s - P.length - P.spanOf(behind).to, 20 - 6 + 10 - 6, 'the one behind, which faces the other way: its tail is the nearer');
  near(P.spanOf(behind).to - P.spanOf(behind).from, 6, 'its length');
  assert.equal(P.spanOf(behind).same, false);
  assert.equal(P.spanOf(off), null);
  near(ahead.spanOf(P).to, ahead.s - 12.6 - (40 - 12.6), 'and the other way about');
});
test('wagons stand where a layout says, owning no block, marking the pieces and the block under them', () => {
  const { track, wagons } = world();
  const a = wagons.stand([stock(), stock()], locate(track, 'siding'), { facing: -1 }), b = wagons.stand([stock()], locate(track, 'mid', 60));
  assert.ok(wagons.cuts.length === 2 && wagons.cuts[0] === a && wagons.cuts[1] === b);
  assert.deepEqual([a.auto, a.accidents, a.unsignalled, a.service, a.name, a.status, a.hidden], [false, false, true, 'wagons', 'wagons', 'standing', false]);
  near(a.length, 12.6, 'two wagons');
  assert.equal(a.owned.size + b.owned.size, 0);
  assert.ok(a.standsOn().length >= 3 && a.standsOn().every(seg => seg.wagons.has(a) && !seg.wagons.has(b)));
  assert.ok(blocksOf(a).length === 1 && blocksOf(a)[0].wagons.size === 1 && blocksOf(a)[0].wagons.has(a));
  assert.notEqual(blocksOf(a)[0], blocksOf(b)[0]);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, a.standsOn().length + b.standsOn().length);
  assert.ok(a.group.parent === wagons.group && b.group.parent === wagons.group);
  // facing -1: its front is at the label and the rest lies on towards the buffers
  const at = locate(track, 'siding');
  assert.ok(a.standsOn().includes(at.seg) && a.path.find(e => e.seg === at.seg).dir === -at.dir);
  // taken away, nothing is left of it on the track
  assert.equal(wagons.release(a), a);
  assert.ok(wagons.cuts.length === 1 && wagons.cuts[0] === b);
  assert.equal(track.segments.filter(seg => seg.wagons?.has(a)).length, 0);
  assert.equal(blocksOf(a)[0].wagons.size, 0);
});
test('wagons cannot be stood on points, on the changer, in a yard that is worked, or where they have no rails', () => {
  const { track, wagons } = world();
  assert.throws(() => wagons.stand([stock(), stock()], locate(track, 'in', 8)), /wagons cannot stand there: not on points/);
  assert.throws(() => wagons.stand([stock(BOTH)], locate(track, 'ch', 3)), /wagons cannot stand there: not on the gauge changer/);
  assert.throws(() => wagons.stand([stock()], locate(track, 'deep')), NoRails);
  assert.equal(wagons.cuts.length, 0);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
  assert.ok(wagons.stand([stock()], locate(track, 'yardStem', 30)));               // no yard is worked here: its track is plain track
  const worked = world(undefined, { shunt: {} });
  assert.throws(() => worked.wagons.stand([stock()], locate(worked.track, 'yardStem', 30)), /wagons cannot stand there: .*yard/);
});
test('a wagon that changes gauge stands standard on four rails unless the layout says narrow; one that cannot is left as it is', () => {
  const { track, wagons } = world();
  const plain = wagons.stand([stock(BOTH)], locate(track, 'stub')), set = wagons.stand([stock(BOTH), stock()], locate(track, 'four'), { gauge: 'narrow' });
  assert.deepEqual(plain.vehicles.map(v => v.userData.gauge), ['standard']);
  assert.deepEqual(set.vehicles.map(v => [v.userData.gauge, v.userData.slide]), [['narrow', 1], ['standard', 0]]);
  set.update(0); set.update(0);
  assert.deepEqual(set.vehicles.map(v => v.userData.gauge), ['narrow', 'standard']);
  // on standard track the layout's wish cannot be met, and the wagon stands standard
  const no = wagons.stand([stock(BOTH)], locate(track, 'mid'), { gauge: 'narrow' });
  assert.deepEqual(no.vehicles.map(v => v.userData.gauge), ['standard']);
});
test('a hidden cut is found by a train in the player\'s hand within 40 m, and by nothing else', () => {
  const w = world(), { track, wagons, found } = w;
  const cut = wagons.stand([stock()], locate(track, 'east', 30), { hidden: true });
  assert.deepEqual([cut.hidden, wagons.shown().length, cut.group.parent === wagons.group], [true, 0, true]);
  const T = train(track, 'T', 'east', 10, [STD], { auto: true });                  // 20 m off, its own driver's
  step(w, [T]);
  assert.equal(cut.hidden, true);
  const P = train(track, 'P', 'east', -60);                                        // 90 m off
  step(w, [T, P]);
  assert.equal(cut.hidden, true);
  P.place(locate(track, 'east')); P.update(0);                                     // 30 m off
  step(w, [T, P]);
  assert.equal(cut.hidden, false);
  assert.ok(found.length === 1 && found[0] === cut && wagons.shown().length === 1 && wagons.shown()[0] === cut);
});
```

(If the last line of the `yardStem` test finds `Train.place` unhappy on yard track, stand the wagon at `yardStem, 80` instead: any place on the yard's sidings will do. The two imports the later tests need, `MEET` and `runWorld`, come with them in Task 3.)

- [ ] **Step 3: Run it capped; it fails** (`Cannot find module … src/wagons.js`).

- [ ] **Step 4: `Train.spanOf`.** In `src/train.js`, before `standsOn()`:

```js
  /**
   * Where another train lies on this one's route: { from, to, same }, the stretch of `path` it stands on in
   * this train's own metres (the front of this train is at `s`, its tail at `s - length`), and whether it
   * faces the same way along it; null if none of it is on this route. (Wagons to be coupled, src/wagons.js.)
   */
  spanOf(other) {
    const lo = other.s - other.length, hi = other.s, on = new Map();
    for (const x of other.path) if (x.s0 <= hi && x.s0 + x.seg.len >= lo) on.set(x.seg, x);
    let from = Infinity, to = -Infinity, same = true;
    for (const e of this.path) {
      const x = on.get(e.seg);
      if (!x) continue;
      const a = Math.max(lo, x.s0) - x.s0, b = Math.min(hi, x.s0 + x.seg.len) - x.s0, fwd = x.dir === e.dir;
      from = Math.min(from, e.s0 + (fwd ? a : e.seg.len - b)); to = Math.max(to, e.s0 + (fwd ? b : e.seg.len - a)); same = fwd;
    }
    return to >= from ? { from, to, same } : null;
  }
```

- [ ] **Step 5: `src/wagons.js`,** to the interfaces above, with a header comment that says what a cut is and what the marks do (the two paragraphs above, shortened). It imports `three`, `Train` from `./train.js`, `blockFor` and `carries` from `./gauge.js`, and `setDownFault`, `comesUpon` from `./couple.js`. The marks:

```js
  function mark(cut) {
    cut.marks = cut.standsOn();
    for (const seg of cut.marks) { (seg.wagons ??= new Set()).add(cut); const b = blockFor(seg); if (b) (b.wagons ??= new Set()).add(cut); }
  }
  function unmark(cut) {
    for (const seg of cut.marks || []) { seg.wagons?.delete(cut); blockFor(seg)?.wagons?.delete(cut); }
    cut.marks = null;
  }
```

`stand` places the train (`cut.place(facing < 0 ? { ...loc, dir: -loc.dir } : loc)`, as `makeTrain` in `src/main.js` faces one), then looks for a fault, then sets the gauge (`u.gauge = gauge; u.strips = null` for each vehicle whose `userData.can` includes it, only if `cut.standsOn().every(seg => carries(seg, gauge))`), then adopts. A cut that is refused is not left anywhere: nothing was added to `group` or `cuts` before the fault was looked for.

- [ ] **Step 6: Run `tests/wagons.test.mjs` capped; all six pass.** Then `tests/gauge.test.mjs` and `tests/signals.test.mjs`, capped, each alone: all pass as before.

- [ ] **Step 7: Notes.** `docs/agents/track.md`, section "Wagons on plain track" (Task 1 began it): what a cut is and the marks it leaves; the test line, its labels and its sections (the drawing and the list under "The test line" above). `AGENTS.md`: after the row for `src/couple.js`, exactly

```
| `src/wagons.js` | Wagons standing on plain track (`buildWagons`): stood by a layout or set down, picked up at the tail, and what meets them |
```
  and in the row for `generators/`, after the words about `mine-test-line.mjs`, `; \`couple-test-line.mjs\` the coupling test line (\`?scene=scene-couple-test\`)`. Say what `wc -c AGENTS.md` gives.

- [ ] **Step 8: The whole suite capped:** the count of `figures.txt` and 12 more in all (6 of Task 1, 6 of this); all pass. **The three worlds:** three lines, each `same`.

- [ ] **Step 9: Commit.**

```bash
git add src/wagons.js src/train.js generators/couple-test-line.mjs generators/scene-couple-test.mjs packs/scene-couple-test tests/wagons.test.mjs docs/agents AGENTS.md
git commit -m "Cuts of wagons can stand on plain track, marking the pieces and blocks under them; a test line to couple on. Nothing in the game uses them yet"
```

---

### Task 3: What the signals make of standing wagons, and a layout's own in the game

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A still is `PORT=8126 tools/shot.sh <name> '<query>'`: it saves `scratch/shots/<name>.png` and `<name>.page.png` (the whole page, with the desk) and prints the train's state. Open the picture with the Read tool and say in the report what is in it; a still is not motion.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Modify: `src/train.js` (`_signals`, line 1059, `// whose train shows us the red`; `update`, line 1569, `this._red = this.unsignalled ? Infinity : this._signals();`; a new method after `spanOf`), `src/signals.js` (`updateSignals`, line 418, `sig.clear = b.kind === 'points' ?`), `src/shunt.js` (`setDown`, line 332, `if (into.some(r => net.roads[r].segs.includes(engine.path[`), `src/main.js` (the import of `./shunt.js`, line 39; `if (shunt) scene.add(shunt.group);`, line 246; `shunt.addEngine(await vehicle(['train-loco-saddle'], placeholderLoco));`, line 373; the block that begins `// Wagons left standing in sidings (layout \`standing\`)`, lines 377 to 388; `const runOn = seconds =>`, line 827; `window.game = {`, line 833; the frame loop's `shunt?.update(dt);`, line 867, and `if (farTrains) for (const t of trains) for (const v of t.vehicles) {`, line 900), `tools/run-world.mjs`, `src/layout.js` (its header, line 37, `//     standing: [`, and line 44, `//     shunt: { root: 'label', service }`), `generators/INSTRUCTIONS.md` (line 742, `` `standing: [{ "at": <label>, "alongM", "rake": [pack ids] }]` ``), `tests/wagons.test.mjs`, `docs/agents/track.md`, `docs/agents/urls.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `MEET.standOff` from `src/couple.js` (Task 1: 10 m, how far short of standing wagons the auto-driver stops). From Task 2: on `Train`, `spanOf(other)` → `{ from, to, same }` or `null`, the stretch of this train's own route that another stands on, in its own metres (its front is at `this.s`); on the track, `seg.wagons` and `block.wagons`, a `Set` of the cuts standing there, absent or empty where none do; from `src/wagons.js`, `buildWagons(track, { shunt, onMeet, onFound })` with `group`, `cuts`, `stand(vehicles, loc, { facing, hidden, gauge, name })` (throws where wagons cannot stand), `adopt`, `release(cut)`, `shown()`, `update(dt)` and `meet(dt, trains)` (so far, the finding of hidden cuts); and the test line, `generators/couple-test-line.mjs`, and its scene, `scene-couple-test`, whose yard says `pilot: false` and whose `standing` has two entries: a van and an open wagon in the siding, and one open wagon, hidden, at `west`.
- Produces, on `Train` (`src/train.js`):
  - `_wagonsAhead()` → `{ d, cut }` or `null`: the nearest standing wagons ahead of the front on its route, within the distance it asks for signals in, and how far it may still go (`MEET.standOff` short of them; negative when it is nearer than that).
- A layout's `standing` entry is now `{ at, alongM = 0, rake: [pack ids], facing = 1, hidden = false, gauge }`, each stood by `stand`. A layout's `shunt` may say `pilot: false`: the yard is made and its wagons stood in it, with no pilot.
- `game.wagons` in the page; `tools/run-world.mjs` prints two more keys, `wagons` (`[{ vehicles, hidden, blocks: [ids] }]`, one for each cut standing at the end) and `met` (`[]` until Task 4).

**What the marks do.** For a train with its own driver, a section it would ask for that has wagons in it is as good as one another train holds: it waits at the signal, and the cut is its `_blocker` (it has a `name`, `'wagons'`). A plain section's signal shows red while wagons stand in it and no train has it set. A train under the player's hand is asked nothing: it takes the section as if it were empty, the signal clears for it as it does so, and nothing holds its speed; how it arrives is for the meeting to judge (Task 4). And a train with its own driver that is already in a section with wagons ahead of it (the player set them down and handed the train back; the breakdown crane, which goes into sections others may not) sees them: it stops 10 m short.

- [ ] **Step 1: Write the failing tests.** In `tests/wagons.test.mjs`, the two imports with the others at the top, and the rest at the end:

```js
import { MEET } from '../src/couple.js';
import { runWorld } from '../tools/run-world.mjs';

test('a train with its own driver waits at the signal of a section wagons stand in, and runs on when they are taken away', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 60)), T = train(track, 'T', 'start', 20, [STD, STD], { auto: true });
  run(w, [T], 300);
  assert.deepEqual([T.status, T.waiting, T.speed], ['waiting at a red signal', true, 0]);
  assert.equal(T._blocker, cut);
  assert.ok(gapAhead(T, cut) > 150, 'it stands short of the points before that section');
  assert.equal(blocksOf(cut)[0].owner, null);
  assert.notEqual(blockFor(T.path[T._at(T.s)].seg), blocksOf(cut)[0]);
  wagons.release(cut).group.removeFromParent();
  run(w, [T], 300);
  assert.equal(T.status, 'end of the line');
  assert.equal(T.derailed, null);
});
test('a plain section\'s signal is red while wagons stand in it, for a train with its own driver; a train in the player\'s hand is let in', () => {
  const w = world(200), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'east')), b = blocksOf(cut)[0], signals = track.signals.filter(s => s.protects === b);
  assert.equal(b.kind, 'plain');
  assert.equal(signals.length, 1);
  updateSignals(track, 0);
  assert.equal(signals[0].clear, false);
  assert.ok(track.signals.some(s => s.protects.kind === 'plain' && s.protects !== b && s.clear), 'an empty plain section shows clear');
  const T = train(track, 'T', 'mid', 20, [STD, STD], { auto: true });
  run(w, [T], 300);
  assert.deepEqual([T.status, signals[0].clear], ['waiting at a red signal', false]);
  assert.equal(T._blocker, cut);
  assert.ok(gapAhead(T, cut) > 30 && blockFor(T.path[T._at(T.s)].seg) !== b);
  // the same place, in the player's hand: never held, the signal clears as the section is set for it
  const v = world(200), cut2 = v.wagons.stand([stock()], locate(v.track, 'east')), b2 = blocksOf(cut2)[0], sig = v.track.signals.find(s => s.protects === b2);
  const P = train(v.track, 'P', 'mid', 20);
  let cleared = false, held = false;
  creep(v, P, 1, 3, { until: () => { cleared ||= sig.clear; held ||= P.waiting; return blockFor(P.path[P._at(P.s)].seg) === b2; } });
  assert.deepEqual([cleared, held], [true, false]);
  assert.equal(b2.owner, P);
});
test('in a section of its own a train with its own driver stops ten metres short of wagons standing ahead', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'east')), T = train(track, 'T', 'mid', 20, [STD, STD], { auto: true });
  assert.equal(blockFor(T.path[T._at(T.s)].seg), blocksOf(cut)[0]);
  run(w, [T], 300);
  near(gapAhead(T, cut), MEET.standOff, 'how far short', 0.5);
  assert.deepEqual([T.status, T.speed, T.derailed], ['waiting at a red signal', 0, null]);
  assert.equal(T._blocker, cut);
  // wagons behind it hold nothing
  const v = world(), back = v.wagons.stand([stock()], locate(v.track, 'mid')), U = train(v.track, 'U', 'mid', 40, [STD], { auto: true });
  run(v, [U], 120);
  assert.ok(U.s > 250 && back.derailed === null);
});
test('run-world stands a layout\'s wagons, and the engine that waits there does not move', async () => {
  const r = await runWorld({ layout: LINE, trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'mid', alongM: 20, waits: true }], seconds: 60 });
  assert.deepEqual([r.clashes, r.derailed, r.met], [0, [], []]);
  assert.deepEqual(r.wagons.map(c => [c.vehicles, c.hidden, c.blocks.length]), [[2, false, 1], [1, true, 1]]);
  assert.equal(r.ends[0].kmh, 0);
  // an engine with its own driver, started west of the wagon that stands hidden on the main line, waits at the signal of its section
  const go = await runWorld({ layout: LINE, trains: [{ name: 'Pilot', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'start', alongM: 20 }], seconds: 300 });
  assert.deepEqual([go.clashes, go.derailed, go.ends[0].kmh, go.ends[0].blocker], [0, [], 0, 'wagons']);
});
```

(`T.status` at the buffers is `'end of the line'`: the auto-driver's own words, seen in Node when this plan was written.)

- [ ] **Step 2: Run it capped; the four new tests fail** (the trains with their own drivers run on through the wagons, and `runWorld` gives no `wagons`).

- [ ] **Step 3: The auto-driver and the signals.** In `src/train.js`, in `_signals`, straight after the line `this._blocker = want.find(x => x.owner)?.owner || null;   // whose train shows us the red`:

```js
        // Standing wagons close a section to a train with its own driver, as a train in it would (src/wagons.js marks it).
        if (!this._blocker && this.auto) this._blocker = want.map(x => (x.wagons?.size ? [...x.wagons][0] : null)).find(Boolean) || null;
```

After `spanOf`, the sight of them:

```js
  /** Standing wagons ahead on this train's route, within the distance it asks for signals in: { d, cut }, how far it may still go (`MEET.standOff` short of them), or null. */
  _wagonsAhead() {
    const need = this.speed * this.speed / (2 * SERVICE_BRAKE * 0.8) + 150;
    let best = null;
    for (let i = this._at(this.s); i < this.path.length && this.path[i].s0 - this.s < need; i++) {
      for (const cut of this.path[i].seg.wagons || []) {
        const span = this.spanOf(cut);
        if (!span || span.to <= this.s) continue;          // (behind the front: none of its business)
        const d = span.from - this.s - MEET.standOff;
        if (!best || d < best.d) best = { d, cut };
      }
    }
    return best;
  }
```

and in `update`, straight after `this._red = this.unsignalled ? Infinity : this._signals();`:

```js
    // A train with its own driver stops short of wagons standing in its own section (set down there, or met by the crane).
    if (this.auto && !this.unsignalled && !this.derailed) { const w = this._wagonsAhead(); if (w && w.d < this._red) { this._red = w.d; this._blocker = w.cut; } }
```

In `src/signals.js`, in `updateSignals`, the line becomes

```js
    sig.clear = b.kind === 'points' ? !!taken && b.via === sig.last : (!b.owner && !b.wagons?.size) || !!taken;
```

with the comment above it saying so: plain track shows clear whenever it is empty of trains and of standing wagons.

- [ ] **Step 4: `tools/run-world.mjs`, and a yard nobody works.** The test line's yard says `pilot: false`: its one lead is the only way in and out, and a pilot waiting on it would shut every train in. So `shunt.addEngine(placeholderLoco());` becomes `if (layout.shunt.pilot !== false) shunt.addEngine(placeholderLoco());` (the cuts are put in as before), and in `src/shunt.js`, in `setDown`, the line that asks where the pilot stands begins `if (engine && into.some(` (with no pilot, `engine` is `null` there, and the line threw). Then, in `tools/run-world.mjs`, import `buildWagons` from `../src/wagons.js`; after the yard is made, `const met = [], wagons = buildWagons(track, { shunt, onMeet: m => met.push({ kind: m.kind, by: m.by.name, into: m.into.name, kmh: Math.round(m.speed * 3.6) }) });` and, for each of `layout.standing || []`, `wagons.stand(def.rake.map(id => vehicle([id])), locate(track, def.at, def.alongM || 0), def)`; in the loop, after `shunt?.update(STEP);`, `wagons.meet(STEP, trains); wagons.update(STEP);`; and the result gains `wagons: wagons.cuts.map(c => ({ vehicles: c.vehicles.length, hidden: c.hidden, blocks: [...new Set(c.standsOn().map(s => s.block?.id).filter(x => x !== undefined))] }))` and `met`. Making the wagons must not use up the chances the tool seeds for the yard: three.js names every object it makes by `Math.random`, so with one more group made there the pilot sorts otherwise, and the steelworks prints something else (it did when this was tried). So `Math.random = seeded(7);` becomes `const chances = Math.random = seeded(7);`, and round the lines that make and stand the wagons:

```js
    Math.random = random;                 // (three.js names every object it makes by chance: these must not use up the yard's)
    // … const met = [], wagons = buildWagons(…); and the loop that stands the layout's own …
    Math.random = chances;
```

  Say both keys in the comment at the top of the file and in `runWorld`'s own.

- [ ] **Step 5: Run `tests/wagons.test.mjs` capped; all ten pass.** Then `tests/gauge.test.mjs` and `tests/signals.test.mjs`, capped, each alone: all pass as before.

- [ ] **Step 6: `src/main.js`.** Import `buildWagons` from `./wagons.js`. The line `shunt.addEngine(await vehicle(['train-loco-saddle'], placeholderLoco));` becomes `if (track.layout.shunt.pilot !== false) shunt.addEngine(await vehicle(['train-loco-saddle'], placeholderLoco));`. After `if (shunt) scene.add(shunt.group);`:

```js
// Wagons standing on plain track (src/wagons.js): a layout's `standing`, and whatever a train sets down.
const meetings = [];        // the last meetings, newest last: { kind, by, into, speed, coupled } (names, m/s, how many vehicles coupled)
const wagons = buildWagons(track, { shunt, onMeet: m => { meetings.push({ kind: m.kind, by: m.by.name, into: m.into.name, speed: m.speed, coupled: m.coupled || 0 }); if (meetings.length > 50) meetings.shift(); } });
scene.add(wagons.group);
```

Replace the whole block that begins `// Wagons left standing in sidings (layout \`standing\`). They are scenery on rails` (its `for` loop and all) with:

```js
// Wagons left standing (a layout's `standing`): real ones, that a train can back on to and couple (src/wagons.js).
for (const def of track.layout.standing || []) {
  try {
    const cut = wagons.stand(await Promise.all(def.rake.map(id => vehicle([id], () => placeholderCoach(0x7a2230)))), locate(track, def.at, def.alongM || 0), def);
    cut.groundY = (x, z) => ground.at(x, z).y; cut.settle = settle;
  } catch (e) { console.warn(`standing wagons: ${e.message}`); }
}
```

In `runOn`, after `shunt?.update(0.05);`, add `wagons.meet(0.05, trains); wagons.update(0.05);`; in the frame loop, after `shunt?.update(dt);`, add `wagons.meet(dt, trains); wagons.update(dt);`. In `window.game = {`, after `shunt,`, add `wagons, meetings,`.

  And the swap of near and far models: a vehicle over 300 m from the camera is drawn as a plain stand-in, and the frame loop looks only at `trains`, so wagons set down while the camera is far off would keep their stand-ins for good (and a layout's would be drawn in full at any distance). `if (farTrains) for (const t of trains) for (const v of t.vehicles) {` becomes `if (farTrains) for (const t of [...trains, ...wagons.cuts]) for (const v of t.vehicles) {`. No test in Node can hold it, since `src/main.js` needs a page: Step 8 looks at it once, and the report says so.

- [ ] **Step 7: What a layout says.** In `src/layout.js`'s header the line that begins `//     shunt: { root: 'label', service }` gains `pilot` (`pilot: false`: a yard nobody works: no pilot is put in it, and its wagons stand until a train takes them), and `generators/INSTRUCTIONS.md` says the same in a sentence where it describes `shunt` (line 743, `` `shunt: { "root": <label> }` makes a shunting yard ``). The two lines about `standing` in the header become: `standing: [ { at: 'label', alongM, rake: [pack ids], facing, hidden, gauge } ]   wagons left standing with their front that far beyond a label: real ones, to be coupled (src/wagons.js). facing -1: against the way the line is laid. hidden: on no map or list till a driven train comes within 40 m. gauge 'narrow': those that can are set narrow, on track that carries it`. In `generators/INSTRUCTIONS.md` the sentence that begins `` `standing: [{ "at": <label>, "alongM", "rake": [pack ids] }]` leaves wagons standing there `` is rewritten to say the same four things, and three rules: not on points, a gauge changer, a crossing or a turntable, nor in a shunting yard (an entry that breaks one is left out with a warning); where a train with its own driver runs, standing wagons stop it for good, so stand them in sidings; and, since coupling is at the tail, stand them where an engine can back on to them.

- [ ] **Step 8: Seen.** `PORT=8126 tools/shot.sh couple-siding 'scene=scene-couple-test&cam=free&at=siding,-6,7,10,150,-12'` (the `at=` figures are a first try: move the camera until both wagons are in the picture) and `PORT=8126 tools/shot.sh couple-pilot 'scene=scene-couple-test&cam=side'`. Open both. The first must show a van and an open wagon standing on the siding beside the main line, on the rails, the right way up; the second the saddle tank standing on the main line, and its printed state `kmh` 0. Say what each shows. Write the figures that worked down: Step 9 puts them in `docs/agents/urls.md`. Then the first again after dark, `PORT=8126 tools/shot.sh couple-siding-night 'scene=scene-couple-test&time=23&cam=free&at=<the same figures>'`: the two wagons are still there on the rails, dark against the ground; nothing of theirs is lit, and nothing was before.

  Then the near and far models, once, with a scratch script (`scratch/plan-2/far.js`, not kept), run as `PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' scratch/plan-2/far.js`:

```js
const { game } = window, cut = game.wagons.shown()[0], p = cut.lead.position, out = {};
const frames = n => new Promise(done => { const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done()); tick(); });
await frames(8);
for (const [what, m] of [['near', 20], ['far', 500], ['near again', 20]]) {
  const from = p.clone(); from.x += m; from.y += 10;
  game.rig.teleport(from, p);
  await frames(8);
  out[what] = cut.vehicles.map(v => (v.userData.far ? (v.userData.far.visible ? 'stand-in' : 'in full') : 'has no stand-in'));
}
return out;
```

  Every wagon that has a stand-in is `in full` near, `stand-in` far and `in full` near again. Put what it printed in the report.

- [ ] **Step 9: Notes.** `docs/agents/track.md`, section "Wagons on plain track": what the marks do to a train with its own driver, to a signal and to a train in the player's hand; the 10 m; a layout's `standing` and its four fields, and `pilot: false`. In the same file, the yard's paragraph that says `` `standing` in a layout still leaves wagons on a siding as scenery `` is put right (the sentence runs over a line end in the file). `docs/agents/urls.md`: after the line for `scene-mine-test`, one for `/?scene=scene-couple-test` and its labels (`start`, `yd`, `yardStem`, `y1`, `west`, `in`, `siding`, `mid`, `east`, `stdEnd`, `ch`, `four`, `fork`, `stub`, `deep`), with the `&cam=free&at=…` from which Step 8 saw the two wagons in the siding (Task 5 uses it again). `docs/agents/known-gaps.md`: take out the sentence that begins "The refusal of standing wagons has never" and ends "no world has any" (it runs over two lines of the file; it is tested now) and, of the item that begins "A vehicle that changes gauge, placed on four-rail track, is set standard", say that a layout's `standing` wagons can now say `gauge: 'narrow'` and a train still cannot; and add:
  - Wagons standing on a running line stop every train with its own driver behind them for good: nothing clears them but the player. The breakdown crane is stopped by them too, 10 m short, and a wreck beyond them lies until it rights itself (600 s). (Task 4 mends the half of this that matters most, and rewrites this item.)
  - A train in the player's hand is let into a section that holds only wagons with nothing to slow it; the signal clears for it.
  - No world of the three has standing wagons: seen only on the test line, in stills.

- [ ] **Step 10: The whole suite capped:** the count of `figures.txt` and 16 more in all (4 of this task); all pass. **The three worlds:** three lines, each `same`. Also `node tools/check-signals.mjs`, capped: it passes as before.

- [ ] **Step 11: The baseline,** for Task 2 and this one together. 27 PASS, no FAIL.

- [ ] **Step 12: Commit.**

```bash
git add src/train.js src/signals.js src/shunt.js src/main.js src/layout.js tools/run-world.mjs generators/INSTRUCTIONS.md tests/wagons.test.mjs docs/agents
git commit -m "A layout's standing wagons are real ones: they close their section to a train with its own driver, and one may be hidden until a driven train comes on it"
```

---

### Task 4: Picking up

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A still is `PORT=8126 tools/shot.sh <name> '<query>'`: it saves `scratch/shots/<name>.png` and `<name>.page.png` (the whole page, with the desk) and prints the train's state. Open the picture with the Read tool and say in the report what is in it; a still is not motion.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `tools/couple-checks/helper.mjs`, `tools/couple-checks/couple.js`
- Modify: `src/wagons.js`, `src/train.js` (the crane's errand, line 1483, `this.errand.stuck = b && b === this.errand.train ?`; the constructor, line 435, `this.tows = [];`; `split`, line 471; `derail`, line 1203, `derail(out, accident = false) {`), `src/main.js` (`couple: () => { const why = shunt ? shunt.couple(train) : 'no yard here';`, line 475; `else if (e.code === 'KeyY')`, line 579; the desk's `const wagons = shunt?.near(train);`, lines 706 to 708; `{ const s = shunt?.said; if (s) { note = s; noteFor = 5; } }`, line 869), `index.html` (the key list, line 299, `<dt>Y</dt>`), `tests/wagons.test.mjs`, `docs/agents/track.md`, `docs/agents/checking.md`, `docs/agents/known-gaps.md`

- Consumes: `MEET`, `meeting(closing, accidents)`, `canCouple(a, b, seg)` (Task 1); `Train.spanOf`, the cuts and their marks, `stand`, `adopt`, `release` (Task 2); `Train._wagonsAhead` (Task 3: a train with its own driver stops 10 m short of standing wagons, which are then its `_blocker`); the test helpers above.
- Produces, on `Train`:
  - `picked`: how many vehicles at its tail were coupled on plain track; 0 when a train is made; `split(n)` lowers it by `n`, never below 0. (Task 5 sets them down by it.)
  - `derail(out, accident = false, force = false)`: with `force`, a train whose `accidents` is off comes off too. Everything else as it was. (Besides wagons, two kinds of train have them off: the breakdown crane, and every engine off an engine shed, `src/yard.js`, line 146. Nothing in this task forces either.)
  - The breakdown crane on its way to a wreck (`errand`), held by standing wagons that lie in the wreck's own section, takes them for part of the wreck: after the six seconds it gives any wreck that shows it a red it has arrived, `errand.far` true, and its gang goes forward on foot, as it does behind a train that stands waiting. Wagons in a section before the wreck's still hold it.
- Produces, from `buildWagons`:
  - `near(train)` → `{ cut, gapM, way: -1 }` or `null`: the nearest cut behind the tail on the train's own route, as the points lie, no more than `MEET.near` away and more than `MEET.gap + 0.35` (nearer than that it is buffered up already). `null` for a train on Auto, one off the rails, one that does not couple, or one going faster than `MEET.bump`; and for a cut that is off the rails.
  - `couple(train)` → `''`, and from then the train is drawn up: each step, in `meet`, its reverser is put back, its brake taken off and its regulator set to 0.3 while it is slower than `MEET.drawUp`, 0 otherwise, for `MEET.drawUpS` seconds at most or until it meets something, is given back to its driver or comes off. Or `'no wagons within 30 m behind the train'` when `near` gives nothing.
  - `meet(dt, trains)`, besides finding: for each train in the player's hand that is moving (not `auto`, not off the rails, not `unsignalled`, `Math.abs(speed) >= 0.02`), the nearest cut beyond the end it is moving towards, within `MEET.gap + 0.3 + Math.abs(speed) * dt`, is met; what follows is below.
  - `said`: read once, it gives the line for the player and is then empty (as the yard's `said`).
- The meeting record, given to `onMeet`: `{ kind, by, into, speed, coupled }`. `kind` is what `meeting` says; `by` is the train that moved and `into` what it met (both `Train`s; a cut's name is `'wagons'`); `speed` is the closing speed in m/s, positive; `coupled` is how many vehicles were coupled by it, 0 if none. A meeting that coupled nothing at under `MEET.tell` is not told (a train pressing on against what it has already met). `game.meetings` keeps the last fifty with names for trains.

**What a meeting does.** Above `MEET.bump` with accidents on (`meeting` says `'accident'`): the line is `Too fast to couple: off the road`; the train keeps 0.4 of its speed and comes off, to either side, as any derailment (the small kind; the breakdown crane comes for it as for any other, from whichever side: with the wagons between, its gang walks the last of the way); the wagons are given half its speed and forced off to the other side, and put themselves back after `MEET.righted` seconds (`derailed.selfRight`), since nobody is sent for wagons; the train's `derailed.into` is the cut's name. Otherwise buffers meet: the train is moved to `MEET.gap` from the wagons (half a metre at most) and stands. Then, if it was its tail that met them and the wagons are on the rails, `canCouple` is asked of the train's last vehicle and the wagon next to it, on the piece under the train's tail; its answer, if there is one, is the line for the player. If it says yes the cut is released; if the cut faces the other way from the train its vehicles are put in the other order (and each one's `strips` set to `null`: what a vehicle that changes gauge remembers of a changer under it is no longer true); `train.join(cut)`; `picked` goes up; the line is `Coupled: 2 wagons` (`1 wagon`). Met with the front, the train stops and that is all.

- [ ] **Step 1: Write the failing tests.** Add to `tests/wagons.test.mjs`:

```js
test('backed on to slowly, wagons in a siding couple: they are part of the train, and nothing of them is left on the track', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'siding'), { facing: -1 }), P = train(track, 'P', 'mid', 20);
  const stood = cut.vehicles.map(v => v.position.clone());
  assert.equal(wagons.near(P), null);                                    // more than 30 m off
  points(track, 'in').mode = 'branch';
  creep(w, P, -1, 1.2);
  assert.deepEqual(P.vehicles.map(v => v.userData.length), [6, 5, 8]);
  assert.deepEqual([P.picked, wagons.cuts.length, wagons.said, P.derailed, P.speed], [2, 0, 'Coupled: 2 wagons', null, 0]);
  near(P.length, 20.2, 'the train with them');
  P.vehicles.slice(1).forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, `wagon ${i} moved`, 1e-3));
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
  assert.deepEqual(met.map(m => [m.kind, m.coupled]), [['couple', 2]]);
  assert.ok(met[0].by === P && met[0].into === cut && met[0].speed > 1 && met[0].speed <= MEET.easy);
  // drawn out through the points on to the main line, they come too and the train holds every section it stands in
  const from = P.s;
  creep(w, P, 1, 3, { until: () => P.s > from + 90 });
  assert.deepEqual([P.vehicles.length, P.derailed, P.standsOn().some(seg => seg.sw)], [3, null, false]);
  assert.ok(blocksOf(P).length >= 1 && blocksOf(P).every(b => b.owner === P));
});
test('wagons that face the other way couple all the same, each where it stood', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'mid', -40), { facing: -1 }), P = train(track, 'P', 'mid', 20);
  const stood = new Map(cut.vehicles.map(v => [v, v.position.clone()]));
  creep(w, P, -1, 1.2);
  assert.deepEqual(P.vehicles.map(v => v.userData.length), [6, 8, 5]);     // the nearer wagon is next to the engine
  for (const v of P.vehicles.slice(1)) near(v.position.distanceTo(stood.get(v)), 0, 'a wagon moved', 1e-3);
  assert.deepEqual([P.picked, wagons.cuts.length, wagons.said], [2, 0, 'Coupled: 2 wagons']);
});
test('the desk is offered wagons within 30 m behind the tail, and the train is drawn up to them', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid')), P = train(track, 'P', 'mid', 18.6);   // its tail 12.6 m past the label, where the wagons' front is
  const n = wagons.near(P);
  assert.ok(n.cut === cut && n.way === -1);
  near(n.gapM, 12.6, 'how far off');
  assert.equal(wagons.couple(P), '');
  let t = 0;
  for (; t < 60 && wagons.cuts.length; t += 0.05) step(w, [P]);
  assert.ok(t < MEET.drawUpS, `drawn up in ${t.toFixed(1)} s`);
  assert.deepEqual([P.vehicles.length, P.picked, P.speed, P.throttle, met[0].kind, met[0].coupled], [3, 2, 0, 0, 'couple', 2]);
  assert.equal(wagons.near(P), null);
  // nothing within reach, wagons ahead only, a train with its own driver, one going too fast: nothing is offered
  const Q = train(track, 'Q', 'east', 0);
  assert.equal(wagons.near(Q), null);
  assert.equal(wagons.couple(Q), 'no wagons within 30 m behind the train');
  const v = world(), ahead = v.wagons.stand([stock()], locate(v.track, 'mid', 40)), behind = v.wagons.stand([stock()], locate(v.track, 'mid', 4)), R = train(v.track, 'R', 'mid', 20);
  assert.ok(v.wagons.near(R).cut === behind && ahead.hidden === false);
  R.auto = true; assert.equal(v.wagons.near(R), null);
  R.auto = false; R.speed = -(MEET.bump + 0.5); assert.equal(v.wagons.near(R), null);
});
test('met with the front, wagons stop the train and do not couple; an engine that does not couple takes nothing', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 80)), P = train(track, 'P', 'mid', 20);
  creep(w, P, 1, 1.2);
  near(gapAhead(P, cut), MEET.gap, 'buffered up');
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, wagons.said, met.length, met[0].kind, met[0].coupled], [1, 0, 1, '', 1, 'couple', 0]);
  // pressing on against them is not told again, and moves nothing
  P.dir = 1; P.brake = 0; P.throttle = 0.6;
  run(w, [P], 10);
  assert.equal(met.length, 1);
  near(gapAhead(P, cut), MEET.gap, 'still buffered up', 0.05);
  const v = world(), cut2 = v.wagons.stand([stock()], locate(v.track, 'mid'));
  const X = new Train(v.track, [stock(STD, 6, { couples: false })], []);
  X.auto = false; X.name = 'Gadfly'; X.place(locate(v.track, 'mid', 20)); X.update(0);
  assert.equal(v.wagons.near(X), null);
  creep(v, X, -1, 1.2);
  near(gapBehind(X, cut2), MEET.gap, 'buffered up');
  assert.deepEqual([X.vehicles.length, X.picked, v.wagons.cuts.length, v.wagons.said], [1, 0, 1, 'Gadfly does not couple']);
});
test('too fast, both come off, and the wagons are back on in a minute and a half; with accidents off nothing comes off', () => {
  const w = world(), { track, wagons, met } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', -40)), P = train(track, 'P', 'mid', 20);
  creep(w, P, -1, 6);
  assert.ok(P.derailed && P.derailed.minor && P.derailed.into === 'wagons' && !P.derailed.selfRight);
  assert.ok(cut.derailed && cut.derailed.minor && cut.derailed.selfRight === MEET.righted);
  assert.deepEqual([wagons.said, P.vehicles.length, wagons.cuts.length, met.map(m => m.kind).join()], ['Too fast to couple: off the road', 1, 1, 'accident']);
  assert.ok(met[0].speed > MEET.bump && met[0].coupled === 0);
  run(w, [P], 100);
  assert.equal(cut.derailed, null);
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)), 'marked where it stands');
  assert.equal(wagons.near(P), null);                                    // the train is still off the road: it waits for the crane, as any train does
  // an engine that never has an accident (?accidents=off) jolts them and couples
  const v = world(), cut2 = v.wagons.stand([stock(), stock()], locate(v.track, 'mid', -40)), Q = train(v.track, 'Q', 'mid', 20);
  Q.accidents = false;
  creep(v, Q, -1, 6);
  assert.deepEqual([Q.derailed, cut2.derailed, Q.vehicles.length, v.met.map(m => m.kind).join()], [null, null, 3, 'jolt']);
  assert.ok(v.met[0].speed > MEET.bump);
});
test('a wagon set narrow on four rails is fetched into the narrow road by a narrow engine; a standard engine takes one over the changer', () => {
  const w = world(), { track, wagons } = w;
  wagons.stand([stock(BOTH)], locate(track, 'four'), { gauge: 'narrow' });
  const N = train(track, 'N', 'deep', 0, [NARROW]);
  creep(w, N, -1, 1.2);
  assert.deepEqual([N.vehicles.length, N.picked, N.vehicles.map(v => v.userData.gauge).join()], [2, 1, 'narrow,narrow']);
  points(track, 'fork').mode = 'branch';
  creep(w, N, 1, 3);
  assert.deepEqual([N.derailed, N.path[N._at(N.s)].seg.gauge, N.path[N._at(N.s - N.length)].seg.gauge, N.vehicles.map(v => v.userData.gauge).join()], [null, 'narrow', 'narrow', 'narrow,narrow']);
  // a standard engine and a wagon that changes: picked up on standard track, hauled over the changer
  const v = world();
  v.wagons.stand([stock(BOTH)], locate(v.track, 'east', -20));
  const E = train(v.track, 'E', 'east', 10), four = locate(v.track, 'four').seg;
  creep(v, E, -1, 1.2);
  assert.deepEqual([E.vehicles.length, E.vehicles.map(u => u.userData.gauge).join()], [2, 'standard,standard']);
  creep(v, E, 1, 1.2, { seconds: 400, until: () => E.path[E._at(E.s - E.length)].seg === four });
  assert.deepEqual([E.derailed, E.vehicles.map(u => u.userData.gauge).join(), E.path[E._at(E.s - E.length)].seg.gauge], [null, 'standard,narrow', 'both']);
  // and a standard engine cannot follow a narrow wagon on to the narrow road: it is held to track with both
  const x = world();
  x.wagons.stand([stock(BOTH)], locate(x.track, 'four', 10), { gauge: 'narrow' });
  const S = train(x.track, 'S', 'four', 30);
  creep(x, S, -1, 1.2);
  assert.equal(S.vehicles.length, 2);
  points(x.track, 'fork').mode = 'branch';
  creep(x, S, 1, 2);
  assert.ok(S.derailed === null && S.standsOn().every(seg => seg.gauge === 'both'));
});
test('the piece under the train\'s tail decides who has rails: a standard wagon met from the narrow road does not couple, a narrow one met from the changer does', () => {
  const w = world(), { track, wagons, met } = w;
  points(track, 'fork').mode = 'branch';
  // (the wagon next to the engine is the one asked: the far one of these two is narrow, and would do)
  const mixed = wagons.stand([stock(), stock(NARROW)], locate(track, 'fork', -0.3)), N = train(track, 'N', 'deep', 0, [NARROW]);
  creep(w, N, -1, 1.2);
  assert.equal(N.path[N._at(N.s - N.length)].seg.gauge, 'narrow');
  near(gapBehind(N, mixed), MEET.gap, 'buffered up');
  assert.deepEqual([N.vehicles.length, N.picked, wagons.cuts.length, wagons.said, met.length, met[0].coupled], [1, 0, 1, 'wagons has no rails there', 1, 0]);
  // a standard engine with its tail on the changer and its front on standard track
  const v = world(), ch = locate(v.track, 'ch').seg;
  v.wagons.stand([stock(NARROW)], locate(v.track, 'ch', ch.len + 6.2));
  const E = train(v.track, 'E', 'stdEnd', -20, [STD, STD], { back: true });
  creep(v, E, -1, 1.2);
  assert.deepEqual([E.vehicles.length, E.picked, v.wagons.said], [3, 1, 'Coupled: 1 wagon']);
});
test('wagons off the rails are not offered and do not couple; back on, they are and do', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid')), P = train(track, 'P', 'mid', 18);
  assert.ok(wagons.near(P));
  cut.derail(1, false, true); cut.derailed.selfRight = 60;
  assert.equal(wagons.near(P), null);
  assert.equal(wagons.couple(P), 'no wagons within 30 m behind the train');
  creep(w, P, -1, 1.2, { seconds: 30 });
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, wagons.said, P.derailed, P.speed], [1, 0, 1, '', null, 0]);
  assert.ok(cut.derailed);
  creep(w, P, 1, 1.2, { seconds: 12 });
  run(w, [P], 60);
  assert.equal(cut.derailed, null);
  assert.ok(wagons.near(P)?.cut === cut);
  creep(w, P, -1, 1.2);
  assert.deepEqual([P.vehicles.length, P.picked], [2, 1]);
});
test('a train is drawn up for forty seconds at most, and no longer than until it has coupled: then its levers are its driver\'s again', () => {
  // the wagons are taken away as it comes: it gives up after 40 s, and till then takes the brake off again
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock()], locate(track, 'mid', 60)), P = train(track, 'P', 'mid', 90), held = () => { P.brake = 1; step(w, [P]); return P.brake; };
  assert.equal(wagons.couple(P), '');
  wagons.release(cut).group.removeFromParent();
  run(w, [P], MEET.drawUpS - 1);
  assert.equal(held(), 0);
  run(w, [P], 2);
  assert.equal(held(), 1);
  // coupled, it is let go at once
  const v = world(), Q = train(v.track, 'Q', 'mid', 18);
  v.wagons.stand([stock()], locate(v.track, 'mid'));
  assert.equal(v.wagons.couple(Q), '');
  for (let t = 0; t < 40 && !Q.picked; t += 0.05) step(v, [Q]);
  assert.equal(Q.picked, 1);
  Q.dir = 1; Q.brake = 1; Q.throttle = 0;
  step(v, [Q]);
  assert.deepEqual([Q.dir, Q.brake, Q.throttle], [1, 1, 0]);
});
test('struck too hard, wagons are thrown on the way the train was going, whichever way they face', () => {
  for (const facing of [1, -1]) {
    const w = world(), { track, wagons } = w;
    const cut = wagons.stand([stock(), stock()], locate(track, 'mid', -40), { facing }), P = train(track, 'P', 'mid', 20);
    const from = P.lead.position.clone(), far = () => Math.min(...cut.vehicles.map(v => v.position.distanceTo(from))), stood = far();
    creep(w, P, -1, 6);
    assert.ok(cut.derailed, 'off');
    assert.ok(far() > stood + 0.1, `facing ${facing}: ${stood.toFixed(2)} m off, then ${far().toFixed(2)}`);
  }
});
test('the breakdown crane comes to a train that came off against wagons from the wagons\' side, though they stand between', () => {
  const w = world(), { track, wagons } = w;
  const cut = wagons.stand([stock(), stock()], locate(track, 'mid', 100)), P = train(track, 'P', 'mid', 200);
  creep(w, P, -1, 6);
  assert.ok(P.derailed && cut.derailed && blocksOf(P)[0] === blocksOf(cut)[0]);
  const crane = train(track, 'Crane', 'start', 60, [STD, STD], { auto: true });
  Object.assign(crane, { accidents: false, service: 'breakdown', errand: { train: P, pos: P.lead.position.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 } });
  run(w, [P, crane], 200);
  assert.deepEqual([crane.errand.arrived, crane.errand.far, crane.speed, crane.derailed], [true, true, 0, null]);
  assert.equal(cut.derailed, null);                                      // (back on by themselves, and still between them)
  assert.ok(gapAhead(crane, cut) > MEET.standOff - 1 && gapAhead(crane, cut) < gapAhead(crane, P));
});
```

- [ ] **Step 2: Run it capped; the eleven new tests fail** (`wagons.near is not a function`, and the like; in the one on the breakdown crane, nothing comes off the rails).

- [ ] **Step 3: `Train`.** In the constructor, before `this.tows = [];`: `this.picked = 0;            // how many vehicles at the tail were coupled on plain track (src/wagons.js): what is set down first`. In `split`, after `this._measure();`: `this.picked = Math.max(0, this.picked - n);`. `derail` becomes `derail(out, accident = false, force = false) {` and its first line `if (this.derailed || !(this.accidents || force)) return;`, the comment beside it saying that wagons struck too hard are forced off, and that any other train with no accidents (the breakdown crane, an engine off an engine shed) stays on. In the errand's part of `_auto` (it begins `// Held at a signal by the wreck itself, or behind a train that stands waiting on the wreck`), between the `for` loop that follows `_blocker` and `this.errand.stuck = b && b === this.errand.train ? …`:

```js
      // Wagons standing in the wreck's own section are part of the wreck: the crane can draw no nearer (src/wagons.js).
      if (b && b.service === 'wagons' && b.standsOn().some(x => this.errand.train.standsOn().some(y => y.block && y.block === x.block))) { b = this.errand.train; far = true; }
```

  (Asking which train owns the block would not do: by then the crane does.)

- [ ] **Step 4: `src/wagons.js`.** Import `meeting` and `canCouple` too. Inside `buildWagons`, `let said = '', drawUp = null;`, and:

```js
  /** The nearest cut beyond one end of a train on its own route, within `reach` metres: { cut, gapM, same }, or null. `way` 1: ahead of its front; -1: behind its tail. */
  function beyond(P, way, reach) {
    const end = way > 0 ? P.s : P.s - P.length;
    let best = null;
    for (let i = P._at(end); i >= 0 && i < P.path.length; i += way) {
      const e = P.path[i];
      if ((way > 0 ? e.s0 - end : end - e.s0 - e.seg.len) > reach) break;
      for (const cut of e.seg.wagons || []) {
        const span = P.spanOf(cut);
        if (!span) continue;
        const gapM = way > 0 ? span.from - end : end - span.to;
        if (gapM > -1 && gapM <= reach && (!best || gapM < best.gapM)) best = { cut, gapM, same: span.same };
      }
    }
    return best;
  }
```

`near` and `couple` are a few lines each on top of it (`beyond(P, -1, MEET.near)`). The rest of `meet`, after the finding of hidden cuts:

```js
    for (const P of trains) {
      if (drawUp?.train === P) {                   // being drawn up to wagons: the regulator is worked for the player
        drawUp.left -= dt;
        if (P.auto || P.derailed || drawUp.left <= 0) drawUp = null;
        else { P.dir = -1; P.brake = 0; P.throttle = Math.abs(P.speed) < MEET.drawUp ? 0.3 : 0; }
      }
      if (P.auto || P.derailed || P.unsignalled || Math.abs(P.speed) < 0.02) continue;
      const way = Math.sign(P.speed), hit = beyond(P, way, MEET.gap + 0.3 + Math.abs(P.speed) * dt);
      if (!hit) continue;
      const { cut } = hit, v = P.speed, kind = meeting(v, P.accidents);
      let coupled = 0;
      if (kind === 'accident') {
        said = 'Too fast to couple: off the road';
        const out = Math.random() < 0.5 ? 1 : -1;
        P.speed = v * 0.4; P.derail(out);
        if (!cut.derailed) { cut.speed = v * 0.5 * (hit.same ? 1 : -1); cut.derail(-out, false, true); }
        if (cut.derailed) cut.derailed.selfRight = MEET.righted;      // (nobody is sent for wagons; the train waits for the crane like any other)
        if (P.derailed) P.derailed.into = cut.name;
      } else {
        // Buffers meet: the train closes up to a coupling's length and stands.
        P.s += THREE.MathUtils.clamp(hit.gapM - MEET.gap, -0.5, 0.5) * way; P.speed = 0; P.throttle = 0;
        if (drawUp?.train === P) drawUp = null;
        const last = P.vehicles.at(-1).userData, first = (hit.same ? cut.vehicles[0] : cut.vehicles.at(-1)).userData;
        const why = way > 0 || cut.derailed ? null : canCouple({ name: P.name, couples: P.couples, can: last.can }, { name: cut.name, couples: cut.couples, can: first.can }, P.path[P._at(P.s - P.length)].seg);
        if (why) said = why;
        if (why === '') {
          coupled = cut.vehicles.length;
          release(cut);
          if (!hit.same) { cut.vehicles.reverse(); for (const w of cut.vehicles) w.userData.strips = null; }
          P.join(cut); P.picked += coupled;
          said = `Coupled: ${coupled} wagon${coupled === 1 ? '' : 's'}`;
        }
        P.update(0);
      }
      if (coupled || Math.abs(v) >= MEET.tell) onMeet?.({ kind, by: P, into: cut, speed: Math.abs(v), coupled });
    }
```

and `get said() { const s = said; said = ''; return s; }` on what `buildWagons` returns.

- [ ] **Step 5: Run `tests/wagons.test.mjs` capped; all pass.** Then `tests/gauge.test.mjs` and `tests/breakdown.test.mjs`, capped, each alone: all pass as before (`derail` and `split` are theirs too).

- [ ] **Step 6: `src/main.js` and the key list.** The action becomes

```js
  couple: () => { const why = wagons.near(train) || !shunt ? wagons.couple(train) : shunt.couple(train); if (why) { note = why; noteFor = 4; } },
```

the key `else if (e.code === 'KeyY') (wagons.near(train) || shunt?.near(train) ? actions.couple : actions.uncouple)();`; on the desk `const wagons = shunt?.near(train);` becomes `const offer = wagons.near(train) || shunt?.near(train);`, and the two lines after it read `offer` where they read `wagons` (the button's words do not change: `Couple (2 wagons 11 m behind)`); and the line that shows what the yard said becomes `{ const s = shunt?.said || wagons.said; if (s) { note = s; noteFor = 5; } }`. In `index.html` the Y key's line becomes `<dt>Y</dt><dd>back on to wagons and couple: in a yard the nearest at either end, anywhere else those behind the train; with wagons coupled, set them down</dd>`.

- [ ] **Step 7: The page scripts' helper.** `tools/couple-checks/helper.mjs`, with a header comment in the manner of `tools/shed-checks/helper.mjs` (what the scripts are, how one is run, that each returns `{ ok, failed, … }`):

```js
import * as THREE from 'three';
import { locate } from '/src/layout.js';
import { buildPackVehicle } from '/src/train.js';

export { locate };
export const game = window.game;
/** A vehicle with nothing to see: its length, and the gauges it can be set to (none said: standard only). */
export const standIn = (lengthM, gaugesM) => buildPackVehicle({ id: 'check-stand-in', kind: 'train', train: { lengthM, ...(gaugesM && { gaugesM }) } }, new THREE.Group());
/** Wait for frames to be drawn: before anything is read after the page loads, and after every game.run. (The desk is redrawn every sixth.) */
export const frames = (n = 8) => new Promise(done => { const tick = () => (n-- > 0 ? requestAnimationFrame(tick) : done()); tick(); });
/** Set points by hand, as the lever does. */
export function points(id, mode) { game.track.switches.find(s => s.id === id).mode = mode; for (const t of game.trains) t.reroute(); }
/** Drive train `t` by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds: true if it came about. */
export function drive(t, v, max, done) {
  Object.assign(t, { auto: false, dir: v < 0 ? -1 : 1, brake: 0 });
  for (let left = max; left > 0; left -= 0.25) {
    if (done()) return true;
    t.throttle = Math.abs(t.speed) < Math.abs(v) ? 0.4 : 0;
    game.run(0.25);
  }
  return !!done();
}
/** Brake to a stand. */
export function halt(t) { t.throttle = 0; t.brake = 1; game.run(10); }
/** Collect what went wrong: want(ok, what) notes `what` when `ok` is false. */
export function checks() { const failed = []; return { failed, want: (ok, what) => { if (!ok) failed.push(what); } }; }
```

- [ ] **Step 8: The page script.** `tools/couple-checks/couple.js`, run as `PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/couple.js`. It imports the helper (`const h = await import('/tools/couple-checks/helper.mjs')`), waits `h.frames()`, and with `t = game.train` checks, in this order, noting each that fails:
  1. two cuts stand and one is shown (`game.wagons.cuts.length === 2`, `game.wagons.shown().length === 1`); the engine is in the player's hand at a stand; the button `#couple` is hidden.
  2. `h.points('in', 'branch')`; `h.drive(t, -3, 200, () => game.wagons.near(t))` comes about; `h.halt(t)`; frames; `#couple` is shown and its words match `/^Couple \(2 wagons \d+ m behind\)$/`.
  3. the button is clicked (`.click()`); the game is run a quarter of a second at a time until `t.vehicles.length === 3` or a minute has passed; frames; then `t.vehicles.length === 3`, `t.picked === 2`, `game.wagons.cuts.length === 1`, `#drive`'s words are `Coupled: 2 wagons`, `#couple` is hidden, and the last of `game.meetings` has `kind: 'couple'`, `coupled: 2`, `into: 'wagons'` and `by` the engine's name.
  4. `h.points('in', 'auto')`, then drawn out 100 m at 3 m/s (`h.drive(t, 3, 120, …)` on `t.s`), halted, frames: not off the rails, three vehicles, each still a child of `t.group`, and `game.clashes === 0` (one train runs on this scene, so this last cannot fail: do not give it as evidence of anything).

  It returns `{ ok: !failed.length, failed, offered: <the button's words>, vehicles: t.vehicles.length, picked: t.picked, meetings: game.meetings, clashes: game.clashes }`. `ok` must be `true`. If the engine does not stand in the player's hand at the start, the scene's `waits` or `?stand=` is not doing what this plan took it to do: say so in the report and start the script by taking it (`Object.assign(t, { auto: false, speed: 0 })`).

- [ ] **Step 9: Seen.** `PORT=8126 tools/shot.sh couple-offer 'scene=scene-couple-test&stand=west,20&cam=side'`. Open `scratch/shots/couple-offer.page.png`: the saddle tank stands on the main line with an open wagon some 11 m behind it, and the bar at the foot of the page has a button that reads `Couple (1 wagon 11 m behind)`. Say what is there. Nothing was watched moving: say so.

- [ ] **Step 10: Notes.** `docs/agents/track.md`, "Wagons on plain track": picking up (at the tail; `near`, the draw-up, what a meeting does, the record and `game.meetings`); that coupled wagons are part of the train (`Train.join`), so they are in its length, hold its sections and change gauge with it, which the yard's towed wagons do not. `docs/agents/checking.md`: after the paragraph on `tools/check-alone.sh`, one on `tools/couple-checks/` (the helper, how a script is run, `couple.js` and what it returns). `docs/agents/known-gaps.md`, added:
  - Coupling on plain track is at the tail only: wagons met with the front stop the train and nothing more. The user has not confirmed this (roadmap question 3).
  - Wagons coupled from their far end are turned end for end in the train. Each stands exactly where it stood, so wagons that look the same from both ends show nothing; one that does not is seen to flip as it couples. (The flask wagon of Plan 7 should look the same from both ends.)
  - A jolt (between 2 and 4 m/s) looks and sounds like a quiet coupling: it is only told apart in the record.
  - A train off the rails after hitting wagons too hard waits for the crane, as any train; the wagons put themselves back after 90 s. Where there is no crane it lies 600 s, as ever. In the item Task 3 wrote ("Wagons standing on a running line stop every train with its own driver…"), what it says of the crane becomes: wagons in the wreck's own section do not keep the breakdown crane from it (its gang walks the rest); wagons in a section before that one do, 10 m short of them, and the wreck lies until it rights itself (600 s).
  - Engines off an engine shed have no accidents (`accidents: false`, `addEngine` in `src/yard.js`; the breakdown crane has none either): in Thornfield one that meets standing wagons at 11.5 m/s couples to them and nothing comes off. It is the shed's own choice and was left. **For Plan 9:** its judgement of accidents would miss every meeting such an engine makes.
  - While a train is drawn up to wagons (the Couple button, for 40 s at most) its brake is taken off at every step, so the player cannot stop it by the brake; if the 40 s run out it rolls on at walking pace until braked. The yard's draw-up has always been so.
  - Picking up has been driven by script only, on the test line; no world of the three has wagons on plain track yet.

- [ ] **Step 11: The whole suite capped** (the count of `figures.txt` and 27 more in all, 11 of this task; all pass), **the three worlds** (three lines, each `same`), **and the baseline** (27 PASS, no FAIL). Say in the report that one thing has no test: that a cut turned end for end forgets the changers under it (`strips = null`).

- [ ] **Step 12: Commit.**

```bash
git add src/wagons.js src/train.js src/main.js index.html tests/wagons.test.mjs tools/couple-checks docs/agents
git commit -m "A train backed on to standing wagons couples them at its tail; too fast, and both are off the road"
```

---
### Task 5: Setting down

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A still is `PORT=8126 tools/shot.sh <name> '<query>'`: it saves `scratch/shots/<name>.png` and `<name>.page.png` (the whole page, with the desk) and prints the train's state. Open the picture with the Read tool and say in the report what is in it; a still is not motion.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- **The page scripts' helper**, `tools/couple-checks/helper.mjs` (made in Task 4), taken in with `const h = await import('/tools/couple-checks/helper.mjs')`: `h.game` (the page's `window.game`); `h.locate(game.track, label, alongM)`; `h.standIn(lengthM, gaugesM)`, a vehicle with nothing to see; `h.frames(n = 8)`, wait for so many frames to be drawn; `h.points(id, mode)`, set points as the lever does (`'straight'`, `'branch'`, `'auto'`); `h.drive(t, v, max, done)`, drive a train by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds, true if it came about; `h.halt(t)`, brake to a stand; `h.checks()` → `{ failed, want(ok, what) }`, which collects what went wrong.
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `tools/couple-checks/haul.js`
- Modify: `src/wagons.js`, `src/main.js` (`uncouple: () => { const why = shunt?.setDown(train);`, line 474; the desk's `const inTow = shunt?.towed(train).reduce(`, line 704), `tests/wagons.test.mjs`, `docs/agents/track.md`, `docs/agents/checking.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `setDownFault(segs)` (Task 1); `adopt`, the marks (Task 2); `Train.picked`, `near`, `couple`, `meet` (Task 4); the test helpers and the page scripts' helper above.
- Produces, from `buildWagons`: `setDown(train)` → `''` when done, or why not, in this order: `'nothing is coupled'` (`train.picked` is 0), `'stop first'` (`Math.abs(train.speed) > 0.3`), or what `setDownFault` says of the pieces under the wagons to be left (the last `picked` vehicles: every piece of the train's route any part of which lies between its tail and the front of the first of them; the pieces the engine stands on do not count). Done, the last `picked` vehicles are `train.split(picked)`, adopted as a cut where they stand, and `picked` is 0.

Only what was picked up is set down: the wagons a train came with are its own, and `Train.split` is not offered for them. Wagons are set down in the order they stand, all at once: the last `picked` vehicles together.

- [ ] **Step 1: Write the failing tests.** Add to `tests/wagons.test.mjs`:

```js
test('set down where the train stands: the wagons stay a coupling\'s length behind it and mark their section; drawn clear of, they can be picked up again', () => {
  const w = world(), { track, wagons } = w;
  wagons.stand([stock(STD, 5), stock(STD, 8)], locate(track, 'mid', -40));
  const P = train(track, 'P', 'mid', 20);
  creep(w, P, -1, 1.2);
  assert.equal(P.picked, 2);
  const from = P.s;
  creep(w, P, 1, 3, { until: () => P.s > from + 60 });
  assert.equal(wagons.setDown(P), '');
  const cut = wagons.cuts[0];
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, cut.vehicles.map(v => v.userData.length).join(), cut.status, cut.unsignalled], [1, 0, 1, '5,8', 'standing', true]);
  near(gapBehind(P, cut), MEET.gap, 'the gap');
  near(cut.length, 13.6, 'their length');
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)) && blocksOf(cut).every(b => b.wagons.has(cut)) && cut.group.parent === wagons.group);
  assert.equal(wagons.near(P), null);                                    // still buffered up to them
  assert.equal(wagons.setDown(P), 'nothing is coupled');
  const at = P.s;
  creep(w, P, 1, 2, { until: () => P.s > at + 8 });
  assert.ok(wagons.near(P).cut === cut && gapBehind(P, cut) > 8);
  creep(w, P, -1, 1.2);
  assert.deepEqual([P.vehicles.length, P.picked, wagons.cuts.length, track.segments.filter(seg => seg.wagons?.size).length], [3, 2, 0, 0]);
});
test('not while moving, not on points, not on the changer; and only what was picked up', () => {
  const { track, wagons } = world();
  const P = train(track, 'P', 'mid', 20, [STD, STD, STD]);
  assert.equal(wagons.setDown(P), 'nothing is coupled');                 // the wagons a train came with are not set down
  P.picked = 2; P.speed = 1;
  assert.equal(wagons.setDown(P), 'stop first');
  const Q = train(track, 'Q', 'in', 14, [STD, STD, STD]);
  Q.picked = 2;
  assert.equal(wagons.setDown(Q), 'not on points');
  const C = train(track, 'C', 'ch', 12, [STD, BOTH, BOTH]);
  C.picked = 2;
  assert.equal(wagons.setDown(C), 'not on the gauge changer');
  assert.deepEqual([P.vehicles.length, Q.vehicles.length, Q.picked, C.vehicles.length, wagons.cuts.length], [3, 3, 2, 3, 0]);
  // an engine standing on the points sets down wagons that stand clear of them
  const Z = train(track, 'Z', 'in', 6, [STD, STD, STD]);
  Z.picked = 2;
  assert.ok(Z.standsOn().some(seg => seg.sw));
  assert.equal(wagons.setDown(Z), '');
  // one picked up behind a wagon the engine came with: only the last is set down
  const R = train(track, 'R', 'east', 0, [STD, STD, STD]);
  R.picked = 1;
  assert.equal(wagons.setDown(R), '');
  assert.deepEqual([R.vehicles.length, R.picked, wagons.cuts.length, wagons.cuts[1].vehicles.length], [2, 0, 2, 1]);
});
test('wagons set down across the end of a section close both sections to a train with its own driver', () => {
  let w, cut = null, P;
  for (let x = 100; x < 330 && !(cut && blocksOf(cut).length === 2); x += 3) {
    w = world(200); P = train(w.track, 'P', 'mid', x, [STD, STD, STD]); P.picked = 2;
    assert.equal(w.wagons.setDown(P), '');
    cut = w.wagons.cuts[0];
  }
  const [a, b] = blocksOf(cut);
  assert.ok(a && b && a.kind === 'plain' && b.kind === 'plain' && a.wagons.has(cut) && b.wagons.has(cut));
  creep(w, P, 1, 6, { seconds: 300, until: () => !P.owned.has(a) && !P.owned.has(b) });
  assert.ok(!P.owned.has(a) && !P.owned.has(b) && a.owner === null && b.owner === null);
  const T = train(w.track, 'T', 'start', 20, [STD], { auto: true });
  run(w, [T, P], 300);
  assert.equal(T._blocker, cut);
  assert.deepEqual([T.status, T.speed], ['waiting at a red signal', 0]);
  assert.ok(![a, b].includes(blockFor(T.path[T._at(T.s)].seg)));
  for (const sig of w.track.signals.filter(s => s.protects === a || s.protects === b)) assert.equal(sig.clear, false);
  // taken away, they hold it no longer: it comes on at least a section's length
  const stoodAt = T.s;
  w.wagons.release(cut).group.removeFromParent();
  run(w, [T, P], 120);
  assert.ok(T.s > stoodAt + 100 && T._blocker !== cut);
});
test('a wagon set narrow is still narrow when it is set down, on the narrow road and on four rails', () => {
  const { track, wagons } = world();
  const N = train(track, 'N', 'deep', 5, [NARROW, BOTH]), F = train(track, 'F', 'four', 10, [NARROW, BOTH]);
  F.vehicles[1].userData.gauge = 'narrow';
  F.update(0);
  for (const P of [N, F]) {
    P.picked = 1;
    assert.equal(P.vehicles[1].userData.gauge, 'narrow');
    assert.equal(wagons.setDown(P), '');
    const cut = wagons.cuts.at(-1);
    assert.equal(cut.vehicles[0].userData.gauge, 'narrow');
    cut.update(0); cut.update(0);
    assert.equal(cut.vehicles[0].userData.gauge, 'narrow');
  }
});
```

- [ ] **Step 2: Run it capped; the four new tests fail** (`wagons.setDown is not a function`).

- [ ] **Step 3: `setDown`,** in `buildWagons`, and on what it returns. (Task 6 replaces the body when the yard comes into it. It is whole here all the same, because this task's game needs it: not a thing to simplify or to object to.)

```js
  /** Set down the wagons a train picked up, where it stands: '' when done, or why not. */
  function setDown(P) {
    if (!P.picked) return 'nothing is coupled';
    if (Math.abs(P.speed) > 0.3) return 'stop first';
    const n = P.picked, first = P.vehicles.at(-n).userData, from = P.s - P.length, to = P.s - first.offset + first.length / 2;
    const fault = setDownFault(P.path.filter(e => e.s0 < to && e.s0 + e.seg.len > from).map(e => e.seg));
    if (fault) return fault;
    adopt(P.split(n));
    P.update(0);
    return '';
  }
```

(`userData.offset` is a vehicle's middle, measured back from the train's front: `_measure` in `src/train.js`.)

- [ ] **Step 4: Run `tests/wagons.test.mjs` capped; all pass.**

- [ ] **Step 5: `src/main.js`.** The action becomes

```js
  uncouple: () => { const why = shunt?.towed(train).length ? shunt.setDown(train) : wagons.setDown(train); if (why) { note = why; noteFor = 4; } },
```

and on the desk `const inTow = (shunt?.towed(train).reduce((n, c) => n + c.vehicles.length, 0) || 0) + train.picked;`, so that the Set down button shows, and counts, wagons picked up on the line (`Set down 2 wagons`). Wagons the yard has in tow are still set down by the yard's rule; Task 7 joins the two.

- [ ] **Step 6: The page script.** `tools/couple-checks/haul.js`, run as `PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/haul.js`: the engine couples the two wagons in the siding, takes them out through the points, picks up a wagon that changes gauge, hauls all three over the changer and sets them down on four rails. With `h` the helper and `t = game.train`, after `h.frames()`, noting each check that fails:
  1. `h.points('in', 'branch')`; back at 3 m/s until `game.wagons.near(t)`; halt; `game.wagons.couple(t)` gives `''`; run a quarter of a second at a time until `t.vehicles.length === 3` or a minute has passed; then three vehicles and `t.picked === 2`.
  2. `h.points('in', 'auto')`; forward at 4 m/s until the tail is 12 m past the piece labelled `mid` (with `const i = t.path.findIndex(e => e.seg === h.locate(game.track, 'mid').seg)`, that is `i >= 0 && t.s - t.length - (t.path[i].s0 + t.path[i].seg.len) > 12`), 300 s at most; halt. The whole train stands on the main line east of `mid`.
  3. Stand a wagon that changes gauge behind it: `const changer = game.wagons.stand([h.standIn(6, [1.435, 0.861])], h.locate(game.track, 'mid'))` (its front at the label, the rest west of it; nothing to see, an empty group). `game.wagons.near(t)` gives that cut, between 12 m and 30 m off; `game.wagons.couple(t)` gives `''`; run until `t.vehicles.length === 4` or a minute has passed; then four vehicles, `t.picked === 3`, and every vehicle's `userData.gauge` is `'standard'`.
  4. Forward at no more than 2 m/s (the changer's own limit is 15 km/h) until the tail's piece is the one labelled `four` (`t.path[t._at(t.s - t.length)].seg === h.locate(game.track, 'four').seg`), 400 s at most; halt; frames. Then: not off the rails; the gauges are `standard, standard, standard, narrow`; every vehicle is a child of `t.group`; the button `#uncouple` is shown and reads `Set down 3 wagons`.
  5. `game.wagons.setDown(t)` gives `''`; frames; then one vehicle in the train, `t.picked === 0`, three in the cut just made (`game.wagons.cuts.at(-1)`), its last vehicle still `'narrow'`, every piece it stands on four-rail (`seg.gauge === 'both'`), and `#uncouple` is hidden.
  6. `game.clashes === 0` (one train runs on this scene, so this cannot fail: do not give it as evidence of anything), and nothing in `game.meetings` is an `'accident'`.

  It returns `{ ok: !failed.length, failed, gauges, vehicles: t.vehicles.length, cut: <vehicles in the cut>, meetings: game.meetings, clashes: game.clashes }`. `ok` must be `true`.

- [ ] **Step 7: Seen.** After `haul.js` has passed, a still of wagons where a train left them cannot be had from a query alone; take one of the siding, `PORT=8126 tools/shot.sh couple-siding 'scene=scene-couple-test&cam=free&at=<figures>'`, with the `at=` figures that `docs/agents/urls.md` gives for this scene, to see that nothing there has changed (a van and an open wagon stand on the siding beside the main line, on the rails, the right way up), and say that setting down was not watched, only checked by the script.

- [ ] **Step 8: Notes.** `docs/agents/track.md`, "Wagons on plain track": setting down (what is set down, where it may not be, that the cut marks its section at once, so a running line is closed behind the player's train until the wagons are fetched). `docs/agents/checking.md`: `haul.js` and what it returns. `docs/agents/known-gaps.md`, added:
  - Only wagons picked up on plain track can be set down there; the wagons a train came with cannot be uncoupled.
  - Wagons can be set down anywhere on a running line, and nothing warns the player that the trains behind will stand until they are fetched.
  - Setting down has been driven by script only, on the test line.

- [ ] **Step 9: The whole suite capped** (the count of `figures.txt` and 31 more in all, 4 of this task; all pass), **the three worlds** (three lines, each `same`), **and the baseline** (27 PASS, no FAIL).

- [ ] **Step 10: Commit.**

```bash
git add src/wagons.js src/main.js tests/wagons.test.mjs tools/couple-checks/haul.js docs/agents
git commit -m "Wagons picked up on plain track are set down where the train stands, anywhere but on points, a gauge changer, a crossing or a turntable"
```
---

### Task 6: The edge of the yard: the hand-over

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- **No baseline and no page in this task.** Task 7, the other half of the yard's edge, wires this into the page and runs the baseline for both (every item of which has the yard off); the three worlds, two of which have a yard at work, are compared at the end here in its place.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Modify: `src/shunt.js` (`const front = t => {`, line 104; `const freeSidings = () =>`, line 157; `function sort() {`, line 165; `function exchange(train) {`, line 178; `const beyond = r => {`, line 213; `function setDown(train) {`, line 323; `function book(train) {`, line 343; what `buildShunt` returns, line 392, `return { group, net, cuts, stock, update, addCut, addEngine, book, receive, front, rear, meet, towed, setDown,`), `src/wagons.js` (`setDown`), `tests/wagons.test.mjs`, `docs/agents/track.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `setDownFault(segs)` (Task 1); `adopt`, the marks (Task 2); `Train.picked`, `near`, `couple`, `meet` and the meeting record `{ kind, by, into, speed, coupled }` (Task 4); `wagons.setDown` (Task 5), whose body this task replaces; the test helpers above. From `src/shunt.js` as it is: `towed(train)` (the cuts a train has in tow, each a `Train` with `way`: 1 if it faces as the train does, -1 if against it), `front(t)` and `rear(t)` (how far from the yard's root a train's front is, and its front less its length), `net.setRoad(r)`, `net.spot(r, u)`, `addCut(vehicles)`, `cuts`, `stock`, and `CUT_MAX` (37 m, the longest cut the pilot handles).
- Produces, from `buildShunt`:
  - `letGo(train)` → the cuts the train had in tow: they are the yard's no longer (out of `stock`, `towedBy` null), the train has none (`towed(train)` and `train.tows` empty). Nothing else is done to them: the caller takes them.
  - `setDown(train)`, for a train with nothing in tow and `train.picked` above 0: the wagons it picked up on the line are the yard's own from then, if they stand in an empty siding clear of its points (the yard's rule for its own, unchanged): one of `cuts`, on that road, in `stock`, facing away from the root as all the yard's stock does. Refused, the answer is the yard's usual one and the train is whole again with `picked` as it was.
- The pilot chooses only cuts of `CUT_MAX` or less, to sort or to give a goods train, and stands by when there is none.
  - `book(train)` → `false` for a train with `picked` above 0.
- Produces, from `buildWagons`:
  - `setDown(train)` is the one way anything is set down. The yard's wagons in tow first: if any of them stands on the yard's track the yard's own `setDown` answers; otherwise they are left where they stand by the line's rule (`setDownFault` of the pieces under them), let go by the yard and adopted. With nothing in tow, the wagons picked up: if any piece under them is the yard's and there is a yard, the yard's `setDown` answers; otherwise as Task 5 made it: the line's rule, then `train.split(picked)`, adopted where it stands.
- Not in this task (Task 7 does it): what a cut in tow meets on the line, `src/yard.js`, the desk.

**Why.** The yard couples at either end and tows its wagons as trains of their own; the line couples at the tail and makes them part of the train. Each rule holds on its own ground, and this task is where they hand over: in the three worlds it is the only way wagons come to stand on plain track before Plan 7. Wagons pushed into a siding ahead of the engine face the yard's root; the yard measures every one of its own from its front (`front`, `rear`), so such a cut is made again as one that faces the other way, each wagon where it stood.

**A cut taken back can be longer than any the pilot has handled.** A player who sets two of the yard's cuts down on the line and fetches them together brings back 60 m or more. The yard takes them all the same, and the pilot leaves them alone: with the 69 m of neck there is in Ashby Vale, an exchange with a cut of 61 m ran the pilot off the yard's track on to the running line, and one with 82 m threw in the frame loop. They stand until the player fetches them.

- [ ] **Step 1: Write the failing tests.** In `tests/wagons.test.mjs`, the two imports go with the others at the top, and the rest at the end:

```js
import { shuntNet, buildShunt } from '../src/shunt.js';
import { DEFAULT_LAYOUT } from '../src/layout.js';

/** The test line with its yard (no pilot in it, and no wagons until a test puts a cut there): `w.shunt`, and the wagons told of it. */
function yardWorld() {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'));
  const shunt = buildShunt(shuntNet(track, LINE.shunt)), met = [];
  return { track, shunt, met, wagons: buildWagons(track, { shunt, onMeet: m => met.push(m) }) };
}
/** An engine in the test's hand in a yard siding, 12 m short of the cut that stands there: facing it, or (`back`) with its tail to it. */
function inSiding(w, cut, name, back = false) {
  const P = new Train(w.track, [stock()], []), { shunt } = w;
  P.auto = false; P.name = name;
  shunt.net.setRoad(cut.road);
  const loc = shunt.net.spot(cut.road, shunt.rear(cut) - 12 - (back ? P.length : 0));
  P.place(back ? { ...loc, dir: -loc.dir } : loc);
  P.update(0);
  return P;
}
/** Is any of it on the yard's track; is all of it on plain track of the line (no points, none of the yard's)? */
const onYard = t => t.standsOn().some(seg => seg.yard), onLine = t => !t.standsOn().some(seg => seg.yard || seg.sw);

test('the yard\'s wagons towed out and set down on the line are the line\'s; picked up there and taken back into an empty siding, the yard\'s again', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock(STD, 5), stock(STD, 8)]));
  const cut = shunt.cuts[0], road = cut.road, P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);                                                   // the yard couples them at the engine's front
  assert.deepEqual([shunt.towed(P).length, P.vehicles.length, P.picked, shunt.cuts.length], [1, 1, 0, 0]);
  assert.equal(shunt.towed(P)[0], cut);
  // astride the points of the main line, out of the yard: the line's rule refuses, and they stay coupled
  creep(w, P, -1, 2, { seconds: 300, until: () => !onYard(cut) && cut.standsOn().some(seg => seg.sw) });
  assert.equal(wagons.setDown(P), 'not on points');
  assert.equal(shunt.towed(P)[0], cut);
  creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
  assert.ok(onLine(P) && onLine(cut) && !P.derailed);
  assert.equal(wagons.setDown(P), '');
  assert.deepEqual([shunt.towed(P).length, P.tows.length, shunt.cuts.length, shunt.stock.has(cut), wagons.cuts.length, cut.status], [0, 0, 0, false, 1, 'standing']);
  assert.equal(cut.towedBy, null);
  assert.equal(wagons.cuts[0], cut);
  assert.ok(cut.standsOn().every(seg => seg.wagons.has(cut)) && blocksOf(cut).every(b => b.wagons.has(cut)) && cut.group.parent === wagons.group);
  near(gapAhead(P, cut), MEET.gap, 'the gap');
  // the engine that brought them goes away east, out of their section
  const section = blocksOf(cut)[0];
  creep(w, P, -1, 4, { seconds: 300, until: () => !P.owned.has(section) });
  assert.ok(!P.owned.has(section));
  // another engine, from the west and facing west, backs on to them
  const Q = train(track, 'Q', 'start', 60, [STD], { back: true });
  creep(w, Q, -1, 1.2, { seconds: 400 });
  assert.deepEqual([Q.vehicles.map(v => v.userData.length).join(), Q.picked, wagons.cuts.length], ['6,5,8', 2, 0]);
  // it pushes them clear of the points, the points are set for the yard and the siding they came from, and it runs in
  const yd = points(track, 'yd'), clearOf = () => { const e = Q.path.find(x => x.seg.sw === yd); return !Q.occupies(yd) && e && Q.s < e.s0 - 8; };
  creep(w, Q, -1, 2, { seconds: 60, until: clearOf });
  yd.mode = 'branch'; shunt.net.setRoad(road); Q.reroute();
  creep(w, Q, 1, 3, { seconds: 400, until: () => Q.standsOn().every(seg => seg.yard) && shunt.front(Q) > shunt.net.roads[road].end - 8 });
  assert.ok(Q.standsOn().every(seg => seg.yard) && !Q.derailed);
  assert.equal(wagons.setDown(Q), '');
  assert.deepEqual([Q.vehicles.length, Q.picked, shunt.cuts.length, shunt.cuts[0].road, shunt.stock.has(shunt.cuts[0]), shunt.cuts[0].vehicles.length, wagons.cuts.length], [1, 0, 1, road, true, 2, 0]);
  assert.equal(track.segments.filter(seg => seg.wagons?.size).length, 0);
});
test('in the yard the yard\'s rule holds: refused on its lead in its own words, the train whole again; and wagons stood by a layout are not for a yard', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  const Z = train(track, 'Z', 'yardStem', 20, [STD, STD, STD]);
  Z.picked = 2;
  assert.equal(wagons.setDown(Z), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([Z.vehicles.length, Z.picked, Z.vehicles.every(v => v.parent === Z.group), shunt.cuts.length, wagons.cuts.length], [3, 2, true, 0, 0]);
  near(Z.length, 19.2, 'its length');
  assert.throws(() => wagons.stand([stock()], locate(track, 'yardStem', 20)), /wagons cannot stand there/);
  // the yard's wagons in tow, still on the yard's lead: its words too, and they stay coupled; back in their siding, it takes them
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], road = cut.road, P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);
  const far = shunt.front(P);
  creep(w, P, -1, 2, { seconds: 200, until: () => cut.standsOn().some(seg => seg.sw) });
  assert.ok(onYard(cut) && cut.standsOn().some(seg => seg.sw));
  assert.equal(wagons.setDown(P), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([shunt.towed(P).length, wagons.cuts.length], [1, 0]);
  creep(w, P, 1, 2, { seconds: 200, until: () => shunt.front(P) > far - 3 });
  assert.equal(wagons.setDown(P), '');
  assert.deepEqual([shunt.towed(P).length, shunt.cuts.length, shunt.cuts[0].road, wagons.cuts.length], [0, 1, road, 0]);
});
test('wagons pushed into a siding ahead of the engine are taken where they stand, as a cut that faces the way the yard\'s own do', () => {
  const w = yardWorld(), { track, wagons, shunt } = w, road = 0;
  const R = train(track, 'R', 'west', -120, [STD, STD, STD]);
  R.picked = 2;
  points(track, 'yd').mode = 'branch'; shunt.net.setRoad(road); R.reroute();
  // (its front, the end nearer the way in, has to be past the siding's own points)
  const clearAt = Math.max(...Object.values(points(track, 'y1').legs).flat().map(seg => Math.max(...seg.u))) + 1;
  const inside = () => R.standsOn().every(seg => seg.yard && !seg.sw) && shunt.front(R) > clearAt;
  creep(w, R, -1, 2, { seconds: 400, until: inside });
  assert.ok(inside() && !R.derailed);
  const stood = R.vehicles.slice(1).map(v => v.position.clone()), [first, last] = R.vehicles.slice(1);
  assert.equal(wagons.setDown(R), '');
  const cut = shunt.cuts[0];
  assert.deepEqual([R.vehicles.length, R.picked, shunt.cuts.length, cut.road, shunt.stock.has(cut), wagons.cuts.length], [1, 0, 1, road, true, 0]);
  assert.ok(cut.vehicles[0] === last && cut.vehicles[1] === first);       // its front is the end farther in
  [first, last].forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, 'a wagon moved', 1e-3));
  near(shunt.rear(cut) - shunt.front(R) - R.length, MEET.gap, 'the engine to the wagons', 1e-3);
  // and the yard couples them again as it does its own: drawn off and backed on, they are in tow
  creep(w, R, 1, 2, { seconds: 60, until: () => shunt.rear(cut) - shunt.front(R) - R.length > 8 });
  creep(w, R, -1, 1.2);
  assert.deepEqual([shunt.towed(R).length, shunt.cuts.length, R.picked, R.vehicles.length], [1, 0, 0, 1]);
});
test('with the yard\'s wagons at its front an engine still picks up at its own tail; set down, the yard\'s go first and then its own', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock(STD, 5)]));
  const cut = shunt.cuts[0], P = inSiding(w, cut, 'P');
  creep(w, P, 1, 1.2);
  creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
  assert.equal(shunt.towed(P)[0], cut);
  const plain = wagons.stand([stock(STD, 8)], locate(track, 'west', -100));
  creep(w, P, -1, 1.5, { seconds: 200 });
  assert.deepEqual([P.vehicles.map(v => v.userData.length).join(), P.picked, shunt.towed(P).length, wagons.cuts.length], ['6,8', 1, 1, 0]);
  assert.equal(wagons.setDown(P), '');                                   // the yard's wagons, at its front
  assert.deepEqual([shunt.towed(P).length, P.picked, P.vehicles.length, wagons.cuts.length], [0, 1, 2, 1]);
  assert.equal(wagons.cuts[0], cut);
  assert.equal(wagons.setDown(P), '');                                   // then what it picked up
  assert.deepEqual([P.picked, P.vehicles.length, wagons.cuts.length, wagons.cuts[1].vehicles[0].userData.length], [0, 1, 2, 8]);
  assert.equal(wagons.setDown(P), 'nothing is coupled');
});
test('the yard books no train for an exchange that has wagons picked up on the line', () => {
  for (const picked of [0, 2]) {
    const track = buildTrack(DEFAULT_LAYOUT);
    buildBlocks(track, locate(track, 'start'));
    const shunt = buildShunt(shuntNet(track, DEFAULT_LAYOUT.shunt));
    shunt.addEngine(stock(STD, 9));
    assert.ok(shunt.engine && shunt.addCut([stock()]));
    const T = new Train(track, [stock(), stock(), stock()], []);
    T.picked = picked;
    assert.equal(shunt.book(T), !picked);
  }
});
test('a siding that wagons stand in already takes no more: refused in the yard\'s words, and the train is whole again', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], { road } = cut, P = new Train(track, [stock(), stock(), stock()], []);
  P.auto = false; P.name = 'P'; P.picked = 2;
  shunt.net.setRoad(road);
  P.place(shunt.net.spot(road, shunt.rear(cut) - 12)); P.update(0);
  assert.ok(P.standsOn().every(seg => seg.yard && !seg.sw), 'clear of the points');
  assert.equal(wagons.setDown(P), 'wagons can only be set down in an empty siding, clear of its points');
  assert.deepEqual([P.vehicles.length, P.picked, shunt.cuts.length, wagons.cuts.length], [3, 2, 1, 0]);
  assert.equal(shunt.net.roads[road].cut, cut);
});
test('a cut too long for the pilot is taken by the yard and left alone by the pilot: a booked exchange goes by with a shorter one', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  buildBlocks(track, locate(track, 'start'));
  const shunt = buildShunt(shuntNet(track, DEFAULT_LAYOUT.shunt)), { net } = shunt, random = Math.random;
  assert.ok(shunt.addEngine(stock(STD, 9)));
  // an engine nose out in a siding, with eight wagons it picked up on the line at its tail
  const P = new Train(track, [stock(STD, 9), ...Array.from({ length: 8 }, () => stock(STD, 9.7))], []), road = net.sidings[1];
  P.auto = false; P.picked = 8;
  net.setRoad(road);
  const loc = net.spot(road, net.roads[road].end - 4 - P.length);
  P.place({ ...loc, dir: -loc.dir }); P.update(0);
  assert.equal(shunt.setDown(P), '');
  const long = shunt.cuts[0];
  assert.ok(shunt.cuts.length === 1 && long.length > 80);
  // a goods train standing on the reception road
  const T = new Train(track, Array.from({ length: 5 }, () => stock(STD, 8)), []);
  T.auto = false; T.unsignalled = true; T.name = 'Goods';
  net.setRoad(net.reception);
  T.place(net.spot(net.reception, net.roads[net.reception].end - 10)); T.update(0);
  assert.equal(shunt.book(T), false);                                    // nothing here the pilot could give it
  assert.ok(shunt.addCut([stock(STD, 7), stock(STD, 7)]));
  assert.equal(shunt.book(T), true);
  shunt.receive(T);
  let strayed = 0, moved = 0;
  const go = seconds => { for (let i = 0; i < seconds / 0.05; i++) { shunt.update(0.05); if (!shunt.engine.standsOn().every(seg => seg.yard)) strayed++; if (long.road !== road) moved++; } };
  try {
    Math.random = () => 0;                                               // (it would choose the first cut, which is the long one)
    go(500);
    assert.deepEqual([T.held, T.vehicles.map(v => v.userData.length).join()], [null, '8,8,7,7']);
    T.place(locate(track, 'start')); T.update(0);                        // it goes on its way, and the pilot sorts again
    let sorted = 0;
    for (let i = 0; i < 60; i++) { go(10); if (shunt.job) sorted++; }
    assert.ok(sorted > 10);
  } finally { Math.random = random; }
  assert.deepEqual([strayed, moved], [0, 0]);
  assert.ok(shunt.cuts.includes(long) && !long.derailed);
});
```

- [ ] **Step 2: Run it capped; the seven new tests fail** (the first on `'nothing is coupled'` where `'not on points'` is wanted, the second on `''` where the yard's words are wanted).

- [ ] **Step 3: `src/shunt.js`.** Six changes.

  How far from the root a place on a train's route is, now worked out for the front alone, is wanted for either end: `front` becomes

```js
  const uAt = (t, s) => {                          // a place on a train's route (`s`, in its own metres), as distance from the root
    const e = t.path[t._at(s)], d = THREE.MathUtils.clamp(s - e.s0, 0, e.seg.len), along = e.dir > 0 ? d : e.seg.len - d;
    return e.seg.u[0] + (e.seg.u[1] - e.seg.u[0]) * along / e.seg.len;
  };
  const front = t => uAt(t, t.s);
```

  After `freeSidings`:

```js
  const handy = () => cuts.filter(c => c.length <= CUT_MAX);       // the cuts the pilot can handle: a longer one, brought in by a train, stands till a train fetches it
```

  In `sort` the first line becomes `const some = handy(), cut = some[Math.floor(Math.random() * some.length)], free = freeSidings();`, and in `exchange` the line that chooses becomes `const free = freeSidings(), some = handy(), pick = some[Math.floor(Math.random() * some.length)];` (each stands by already when it has no cut: the line after says so). `book`'s first line asks `!handy().length` where it asked `!cuts.length`, and gains `|| train.picked` before `|| !train.couples`. With no long cut in the yard the chances fall exactly as before, so the three worlds print the same.

  Beside `beyond`, the two refusals and where the pilot stands, for both ways of setting down:

```js
  const NOT_HERE = 'wagons can only be set down in an empty siding, clear of its points', PILOT_THERE = 'the pilot is standing in that siding';
  const pilotIn = r => !!engine && net.roads[r].segs.includes(engine.path[engine._at(engine.s)].seg) && front(engine) > beyond(r);
```

  `letGo` goes on what `buildShunt` returns, after `setDown`. `setDown` becomes these three:

```js
  function setDown(train) {
    const mine = towed(train);
    if (!mine.length && !train.picked) return 'nothing is coupled';
    if (Math.abs(train.speed) > 0.3) return 'stop first';
    if (!mine.length) return takeBack(train);
    const into = mine.map(c => {
      const a = c.path[c._at(c.s)].seg, b = c.path[c._at(c.s - c.length)].seg;
      return S.find(r => !net.roads[r].cut && net.roads[r].segs.includes(a) && net.roads[r].segs.includes(b) && rear(c) >= beyond(r) && front(c) <= net.roads[r].end + 0.5);
    });
    if (into.includes(undefined) || new Set(into).size !== into.length) return NOT_HERE;
    if (into.some(pilotIn)) return PILOT_THERE;
    mine.forEach((c, i) => { c.towedBy = null; park(c, into[i])(); });
    tow.delete(train); train.tows = [];
    return '';
  }
  /**
   * Wagons a train picked up on the line (`train.picked`, src/wagons.js), brought into an empty siding: the yard
   * takes them for its own, by the rule above. Refused, the train is as it was.
   */
  function takeBack(train) {
    const n = train.picked, back = train.split(n);
    const ends = [back.s, back.s - back.length].map(s => back.path[back._at(s)]);
    const r = S.find(i => !net.roads[i].cut && ends.every(e => net.roads[i].segs.includes(e.seg)));
    // (How far from the root each end is: a cut pushed in ahead of its engine faces the root, and its front is the nearer end.)
    const u = r === undefined ? [] : [uAt(back, back.s), uAt(back, back.s - back.length)];
    const why = r === undefined || Math.min(...u) < beyond(r) || Math.max(...u) > net.roads[r].end + 0.5 ? NOT_HERE : pilotIn(r) ? PILOT_THERE : '';
    if (why) { train.join(back); train.picked = n; return why; }
    let cut = back;
    if (u[0] < u[1]) {
      // The yard's stock all faces away from the root (`front` and `rear` take it so): the same wagons, where they stand, as a cut that does.
      const e = ends[1], d = THREE.MathUtils.clamp(back.s - back.length - e.s0, 0, e.seg.len);
      cut = new Train(net.track, back.vehicles.slice().reverse(), []);
      for (const v of cut.vehicles) v.userData.strips = null;
      cut.place({ seg: e.seg, d: e.dir > 0 ? d : e.seg.len - d, dir: -e.dir });
    }
    Object.assign(cut, { auto: false, accidents: false, unsignalled: true, service: 'wagons', name: 'wagons', status: 'standing' });
    stock.add(cut); group.add(cut.group); cut.update(0); train.update(0);
    park(cut, r)();
    return '';
  }
  /** Let go of what a train has in tow, where it stands: the cuts, the yard's no longer (src/wagons.js takes them). */
  function letGo(train) {
    const mine = towed(train);
    for (const c of mine) { c.towedBy = null; stock.delete(c); }
    tow.delete(train); train.tows = [];
    return mine;
  }
```

(The part of `setDown` for wagons in tow is as it was, but for its two first lines, the one that sends a train with none to `takeBack`, and the two refusals, which now have names.)

- [ ] **Step 4: `src/wagons.js`.** `setDown` becomes

```js
  /** Set down what a train has coupled, where it stands: '' when done, or why not. The yard's wagons in tow first, then what it picked up. */
  function setDown(P) {
    const tows = shunt?.towed(P) || [];
    if (!tows.length && !P.picked) return 'nothing is coupled';
    if (Math.abs(P.speed) > 0.3) return 'stop first';
    if (tows.length) {
      const segs = tows.flatMap(c => c.standsOn());
      if (segs.some(seg => seg.yard)) return shunt.setDown(P);         // any of them still in the yard: the yard's rule, and its words
      const fault = setDownFault(segs);
      if (fault) return fault;
      for (const c of shunt.letGo(P)) adopt(c);
      return '';
    }
    const n = P.picked, first = P.vehicles.at(-n).userData, from = P.s - P.length, to = P.s - first.offset + first.length / 2;
    const segs = P.path.filter(e => e.s0 < to && e.s0 + e.seg.len > from).map(e => e.seg);
    if (shunt && segs.some(seg => seg.yard)) return shunt.setDown(P);  // brought into a yard: the yard takes them, or says why not
    const fault = setDownFault(segs);
    if (fault) return fault;
    adopt(P.split(n));
    P.update(0);
    return '';
  }
```

(`adopt` moves a cut's group from the yard's group to the wagons': a three.js object has one parent.)

- [ ] **Step 5: Run `tests/wagons.test.mjs` capped; all pass.**

- [ ] **Step 6: Notes.** `docs/agents/track.md`, "Wagons on plain track": a paragraph "The edge of the yard" (the two ways of coupling and where each holds; `letGo` and the adoption; the take-back and the turning of a cut pushed in; that `wagons.setDown` is the one way in, and its order; that a train with wagons picked up is not booked for an exchange; that the pilot leaves a cut over 37 m alone). `docs/agents/known-gaps.md`, added:
  - A yard can be emptied: wagons taken out and left on the line are the line's, and the pilot has nothing to sort until they are brought back.
  - A cut longer than 37 m brought back into a yard is left where it is by the pilot until a train fetches it; it cannot be parted (wagons are set down all together), so it fills its siding till then.
  - A cut pushed into a siding ahead of its engine is turned end for end as the yard takes it (each wagon where it stood): seen only on wagons that look different from their two ends.
  - A goods train the yard has booked, taken in hand by the player and given back to its driver with wagons it did not come with: those it picked up on the line are treated as its own, so the yard keeps up to three of them and a longer lot is parted; with wagons in tow from the yard it stands there, `exchanging wagons at…`, until the player sets them down. (Seen in a probe in Node when this plan was amended, 2026-12-28.)

- [ ] **Step 7: The whole suite capped:** the count of `figures.txt` and 38 more in all (7 of this task); all pass. **The three worlds:** three lines, each `same`.

- [ ] **Step 8: Commit.**

```bash
git add src/shunt.js src/wagons.js tests/wagons.test.mjs docs/agents
git commit -m "A yard lets go of wagons set down out on the line and takes back what is brought into an empty siding; its pilot leaves alone a cut too long for it"
```

---

### Task 7: The edge of the yard: what is in tow, the engine shed and the desk

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **And those of the yard's edge** (made in Task 6): `yardWorld()` → `{ track, shunt, met, wagons }`, the test line with its yard, no pilot in it and no wagons until a test puts a cut there with `shunt.addCut([…])`; `inSiding(w, cut, name, back = false)`, an engine in the test's hand in a yard siding, 12 m short of the cut that stands there, facing it or (`back`) with its tail to it; `onYard(t)`, is any of it on the yard's track; `onLine(t)`, is all of it on plain track of the line. `step` does not call `shunt.update(dt)`: a test that needs the yard's own clock calls it itself.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- **The page scripts' helper**, `tools/couple-checks/helper.mjs` (made in Task 4), taken in with `const h = await import('/tools/couple-checks/helper.mjs')`: `h.game` (the page's `window.game`); `h.locate(game.track, label, alongM)`; `h.standIn(lengthM, gaugesM)`, a vehicle with nothing to see; `h.frames(n = 8)`, wait for so many frames to be drawn; `h.points(id, mode)`, set points as the lever does (`'straight'`, `'branch'`, `'auto'`); `h.drive(t, v, max, done)`, drive a train by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds, true if it came about; `h.halt(t)`, brake to a stand; `h.checks()` → `{ failed, want(ok, what) }`, which collects what went wrong.
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `tools/couple-checks/yard.js`, `tools/shed-checks/picked.js`
- Modify: `src/wagons.js` (`near`, `meet`), `src/yard.js` (line 216, `const trains = () => hooks.trains?.() || [], tow = t => hooks.tow?.(t) || [];`; line 219, `const own = t => t.auto && out.some(e => e.train === t) && !tow(t).length;`; line 326, `for (const { train: t } of out) if (t.toShed !== !tow(t).length)`), `src/main.js` (the `uncouple` action; the desk's `const inTow =`), `tests/wagons.test.mjs`, `tests/through.test.mjs`, `src/changelog.js`, `docs/agents/track.md`, `docs/agents/checking.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `MEET` (Task 1); `Train.spanOf`, the marks (Task 2); `Train.picked`, and in `src/wagons.js` `beyond(P, way, reach)` → `{ cut, gapM, same }` or `null`, `near`, `couple`, `meet` and the meeting record `{ kind, by, into, speed, coupled }` (Task 4); `wagons.setDown(train)`, which sets down whatever a train has coupled, the yard's wagons in tow first, by the yard's rule or the line's as they stand in one or the other, and `shunt.letGo(train)` (Task 6); `shunt.towed(train)`, the cuts a train has in tow, each a `Train` with `way` (1 if it faces as the train does, -1 if against it); the test helpers and the page scripts' helper above. In `tests/through.test.mjs`, that file's own `world`, `run`, `layout` and `placeholderLoco`.
- Produces, from `buildWagons`:
  - `near(train)` → `null` for a train with a cut in tow behind its tail.
  - `meet`: the ends of the cuts a train has in tow meet standing wagons as its own ends do, with the same push back and the same accident; wagons are coupled only when it was the train's own tail that met them.
- `src/yard.js`: an engine off shed with `picked` above 0 is a train with wagons, as one with the yard's in tow is.

**Why.** The yard couples at either end and tows its wagons as trains of their own; the line couples at the tail and makes them part of the train. Task 6 made the hand-over between them; this one is for what happens while a train still has the yard's wagons in tow out on the line, and joins the desk's Couple and Set down to the one way in.

- [ ] **Step 1: Write the failing tests.** At the end of `tests/wagons.test.mjs`:

```js
test('a cut in tow behind the engine is pushed back on to standing wagons: it stops a coupling\'s length off and nothing couples, nor is it offered', () => {
  const w = yardWorld(), { track, wagons, shunt } = w;
  assert.ok(shunt.addCut([stock()]));
  const cut = shunt.cuts[0], A = inSiding(w, cut, 'A', true);
  creep(w, A, -1, 1.2);                                                  // the yard couples them at the engine's tail
  assert.deepEqual([shunt.towed(A).length, A.vehicles.length], [1, 1]);
  creep(w, A, 1, 3, { seconds: 400, until: () => onLine(A) && onLine(cut) && A.s - A.length > A.path.find(e => e.seg.sw?.id === 'yd').s0 + 60 });
  assert.ok(onLine(A) && onLine(cut) && !A.derailed);
  const plain = wagons.stand([stock()], locate(track, 'west', -150));
  const sp = A.spanOf(plain), ct = A.spanOf(cut);
  assert.ok(sp && ct && sp.to < ct.from && gapBehind(A, plain) < MEET.near);  // beyond the tow, and near enough to be offered were the tow not there
  assert.equal(wagons.near(A), null);
  assert.equal(wagons.couple(A), 'no wagons within 30 m behind the train');
  creep(w, A, -1, 1.5, { seconds: 200 });
  near(A.spanOf(cut).from - A.spanOf(plain).to, MEET.gap, 'the tow to the wagons', 1e-3);
  assert.deepEqual([A.speed, A.vehicles.length, A.picked, shunt.towed(A).length, wagons.cuts.length], [0, 1, 0, 1, 1]);
  assert.ok(w.met.length >= 1 && w.met.every(m => m.coupled === 0 && m.into === plain && m.by === A));
  // pushed on to them too hard: the engine and the standing wagons are off the road, as if it had met them itself
  const from = A.s;
  creep(w, A, 1, 3, { until: () => A.s > from + 40 });
  creep(w, A, -1, 5.5, { seconds: 60 });
  assert.equal(w.met.at(-1).kind, 'accident');
  assert.ok(A.derailed && plain.derailed && A.derailed.into === 'wagons' && plain.derailed.selfRight === MEET.righted);
});
test('a cut pushed ahead of the engine stops at standing wagons and couples nothing; pushed on to them too hard, the engine and they come off', () => {
  for (const [pace, kind] of [[1.5, 'couple'], [5.5, 'accident']]) {
    const w = yardWorld(), { track, wagons, shunt } = w;
    assert.ok(shunt.addCut([stock()]));
    const cut = shunt.cuts[0], P = inSiding(w, cut, 'P');
    creep(w, P, 1, 1.2);                                                 // the yard couples them at the engine's front
    creep(w, P, -1, 3, { seconds: 300, until: () => onLine(P) && onLine(cut) });
    const from = P.s;
    creep(w, P, -1, 3, { until: () => P.s < from - 110 });                // well back, with the points behind it ahead again
    assert.ok(shunt.towed(P)[0] === cut && P.spanOf(cut).from > P.s);
    // (its front 76 m beyond the cut's, on the engine's own route: 70 m of clear road between them)
    const s = P.spanOf(cut).to + 76, e = P.path[P._at(s)];
    const plain = wagons.stand([stock()], { seg: e.seg, d: e.dir > 0 ? s - e.s0 : e.seg.len - (s - e.s0), dir: e.dir });
    const apart = () => P.spanOf(plain).from - P.spanOf(cut).to;
    assert.ok(Math.abs(apart() - 70) < 0.1, `${apart()} m apart`);
    creep(w, P, 1, pace, { seconds: 100 });
    assert.deepEqual([w.met[0].kind, w.met[0].coupled, P.vehicles.length, P.picked, shunt.towed(P).length, wagons.cuts.length], [kind, 0, 1, 0, 1, 1]);
    assert.ok(w.met[0].by === P && w.met[0].into === plain);
    if (kind === 'couple') near(apart(), MEET.gap, 'the cut ahead to the wagons', 1e-3);
    assert.deepEqual([!!P.derailed, !!plain.derailed, !!cut.derailed], [kind === 'accident', kind === 'accident', false]);
  }
});
```

And in `tests/through.test.mjs`, at the end:

```js
test('an engine off shed with wagons coupled behind it on the line is not driven home; without them it is again', () => {
  const w = world(layout), { yard } = w, [spare] = [yard.addEngine(placeholderLoco()), yard.addEngine(placeholderLoco())];
  yard.call(spare);
  assert.ok(run(w, 300, () => yard.out.includes(spare) && !yard.job), 'off shed');
  run(w, 1);
  assert.equal(spare.toShed, true);
  spare.picked = 2;
  run(w, 1);
  assert.equal(spare.toShed, false);
  spare.picked = 0;
  run(w, 1);
  assert.equal(spare.toShed, true);
});
```

- [ ] **Step 2: Run both files capped.** In `tests/wagons.test.mjs` the two new tests fail (what is in tow runs through the standing wagons); in `tests/through.test.mjs` the new one fails on `toShed`.

- [ ] **Step 3: `src/wagons.js`.** In `near`, before `beyond(P, -1, MEET.near)` is asked:

```js
    // (The yard's wagons in tow behind the tail: what stands beyond them is not at this train's own coupling.)
    if ((shunt?.towed(P) || []).some(c => { const span = P.spanOf(c); return span && span.to <= P.s - P.length + 1; })) return null;
```

In `meet`, the two lines `const way = Math.sign(P.speed), hit = beyond(P, way, …);` and `if (!hit) continue;` become

```js
      // What a train has in tow from a yard goes where it goes: the ends of those cuts meet standing wagons as its own do.
      const way = Math.sign(P.speed), reach = MEET.gap + 0.3 + Math.abs(P.speed) * dt;
      let hit = null, own = false;
      for (const m of [P, ...(shunt?.towed(P) || [])]) {
        const facing = m === P ? 1 : m.way, h = beyond(m, way * facing, reach);
        if (h && (!hit || h.gapM < hit.gapM)) { hit = { ...h, same: h.same === (facing > 0) }; own = m === P; }      // (`same`: as the train itself faces)
      }
      if (!hit) continue;
```

and the line that asks `canCouple` begins `const why = way > 0 || !own || cut.derailed ? null : canCouple(`.

- [ ] **Step 4: `src/yard.js`.** After the line `const trains = () => hooks.trains?.() || [], tow = t => hooks.tow?.(t) || [];`:

```js
  /** Has it wagons: the shunting yard's in tow, or some coupled behind it on the line (src/wagons.js)? */
  const laden = t => tow(t).length > 0 || t.picked > 0;
```

and the two places that read `!tow(t).length` read `!laden(t)`: `const own = t => t.auto && out.some(e => e.train === t) && !laden(t);` and `if (t.toShed !== !laden(t)) { t.toShed = !t.toShed; t.reroute(); }`.

- [ ] **Step 5: Run `tests/wagons.test.mjs` and `tests/through.test.mjs` capped; all pass.**

- [ ] **Step 6: `src/main.js`.** The action becomes

```js
  uncouple: () => { const why = wagons.setDown(train); if (why) { note = why; noteFor = 4; } },
```

and on the desk `const inTow = shunt?.towed(train).reduce((n, c) => n + c.vehicles.length, 0) || train.picked;`: the button counts what the next press sets down, the yard's wagons first.

- [ ] **Step 7: The page script.** `tools/couple-checks/yard.js`, run as `PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-couple-test&stand=west,-60' tools/couple-checks/yard.js`: the engine fetches the yard's wagons, sets them down on the main line, picks them up again and pushes them back into their siding. (The engine starts 60 m west of `west`, facing east, so the hidden wagon there is ahead of it and more than 40 m off.) With `h` the helper, `t = game.train`, `S = game.shunt`, `$ = id => document.getElementById(id)`, after `h.frames()`, noting each check that fails:
  1. The yard is there with no pilot and one cut: `S && !S.engine && S.cuts.length === 1`. `const cut = S.cuts[0], road = cut.road, n = cut.vehicles.length` (three, the first of the cuts `src/main.js` gives every yard; the others find no siding, since a yard keeps one empty).
  2. `h.points('yd', 'branch')`; `S.net.setRoad(road)`; `for (const x of game.trains) x.reroute()`. Back at 3 m/s until `S.near(t)` (400 s at most); halt; frames. `$('couple')` is shown and reads `Couple (3 wagons` and so many metres `behind)`.
  3. `$('couple').click()`; run a quarter of a second at a time until `S.towed(t).length === 1` or a minute has passed; frames. Then one cut in tow, `t.vehicles.length === 1`, `$('drive')` reads `Coupled: 3 wagons`, and `$('uncouple')` is shown and reads `Set down 3 wagons`.
  4. Forward at 3 m/s until neither the engine nor the cut stands on the yard's track or on points (`const onLine = x => !x.standsOn().some(seg => seg.yard || seg.sw)`; 400 s at most); halt; frames.
  5. `$('uncouple').click()`; frames. Then `S.towed(t).length === 0`, `S.cuts.length === 0`, `game.wagons.cuts.includes(cut)`, `cut.group.parent === game.wagons.group`, and `$('uncouple')` is hidden.
  6. Forward at 2 m/s for 15 m; halt; frames. `game.wagons.near(t)?.cut === cut`, and `$('couple')` reads `Couple (3 wagons` and so many metres `behind)` again: the line's offer now. `$('couple').click()`; run until `t.vehicles.length === 1 + n` or a minute has passed; then `t.picked === n` and `!game.wagons.cuts.includes(cut)`.
  7. The points still lie for the yard and that road (`for (const x of game.trains) x.reroute()` once more). With `const y1 = game.track.switches.find(s => s.id === 'y1'), clearAt = Math.max(...Object.values(y1.legs).flat().map(seg => Math.max(...seg.u))) + 1`, back at 2 m/s until `t.standsOn().every(seg => seg.yard && !seg.sw) && S.front(t) > clearAt` (600 s at most); halt; frames. `$('uncouple')` reads `Set down 3 wagons`; click it; frames. Then `S.cuts.length === 1`, `S.cuts[0].road === road`, `S.cuts[0].vehicles.length === n`, `t.vehicles.length === 1`, `t.picked === 0`, `game.wagons.cuts` holds none of those wagons, and `$('uncouple')` is hidden.
  8. `!t.derailed`, nothing in `game.meetings` is an `'accident'`, and `game.clashes === 0` (one train runs on this scene, so this last cannot fail: do not give it as evidence of anything).

  It returns `{ ok: !failed.length, failed, wagons: n, road, yardCuts: S.cuts.length, lineCuts: game.wagons.cuts.length, meetings: game.meetings, clashes: game.clashes }`. `ok` must be `true`. This script was written without a browser: if a step cannot be made as written (the engine is held at a signal while backing through `yd`, say), say in the report what happened and what was done about it.

- [ ] **Step 8: The engine shed.** `tools/shed-checks/picked.js`, in the manner of `tools/shed-checks/tow.js` and with its helper, run as `PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-thornfield&trains=2' tools/shed-checks/picked.js`: one of the shed's own engines is called off shed (`h.callOut(eng)`, the engine chosen as `tow.js` chooses it); two wagons are put behind it as the line couples them (`await h.lengthen(eng, 2); eng.picked = 2;`); the game is run a quarter of a second (`h.game.run(0.25)`, for the shed to see the wagons), then 30 s more with the engine in its own driver's hand, counting in those 30 s the steps at which `eng.toShed` is true (`home`, with `h.run(30, () => { if (eng.toShed) home++; return false; })`); then `eng.picked = 0` and 5 s more. It returns `{ ok: left && home === 0 && again && h.yard.out.includes(eng) && !h.game.clashes && !h.watch.wrecks.size, engine: eng.name, left, home, again: eng.toShed, vehicles: eng.vehicles.length, ...h.facts() }`. `ok` must be `true`: no clash, nothing off the rails, and the engine neither driven home nor taken on shed (`out` still has it). It does not ask for the helper's `clean()`, as the other shed scripts do: that wants one angle of the table watched while a train is held for, and the page goes on running while the wagons' packs load, so by then the engine may have left the table's care and none is watched. Then run `tools/shed-checks/tow.js` the same way: `ok` is `true` as before (the yard's towed wagons still keep an engine off shed).

- [ ] **Step 9: The yard still couples as it did.** `PORT=8126 tools/check-alone.sh`: every case is a `PASS` but one, "a hard hit on a cut is an accident as for any train", which has failed since before this plan (Task 8 settles it).

- [ ] **Step 10: What is new.** In `src/changelog.js` begin a new entry at the top of `CHANGES`, its `v` one more than the highest there, today's date, and one item: `'Wagons: set a yard\'s wagons down out on the line, and back on to them'`. (Tasks 8 and 9 add one line each to this entry.) Run `tests/changelog.test.mjs` capped: it passes.

- [ ] **Step 11: Notes.** `docs/agents/track.md`, "Wagons on plain track", the paragraph "The edge of the yard": what a cut in tow meets on the line, that an engine with wagons picked up is not taken on shed, and the desk's one Set down; in the paragraph on the shunting yard, where it says wagons may only be set down in an empty siding, add that outside the yard they may be set down on any plain track. `docs/agents/checking.md`: `tools/couple-checks/yard.js` and `tools/shed-checks/picked.js`, and what each returns. `docs/agents/known-gaps.md`: the item that begins "Wagons coupled to an engine hold no block" now says it of the yard's towed wagons alone, and that set down on the line and picked up again they are part of the train and hold its sections; and add:
  - Wagons in tow from a yard stay on the rails when their engine comes off after pushing them into standing wagons too hard.
  - The yard's wagons in tow at the front of an engine do not stop it picking up at its tail; in tow behind it, nothing is offered and nothing couples beyond them.
  - The edge of the yard has been driven by script only, on the test line, whose yard has no pilot; in Ashby and Sedgeby yards, with a pilot at work, it has not been driven.

- [ ] **Step 12: The whole suite capped:** the count of `figures.txt` and 41 more in all (3 of this task); all pass. **The three worlds:** three lines, each `same`.

- [ ] **Step 13: The baseline,** for Task 6 and this one together. 27 PASS, no FAIL.

- [ ] **Step 14: Commit.**

```bash
git add src/wagons.js src/yard.js src/main.js src/changelog.js tests/wagons.test.mjs tests/through.test.mjs tools/couple-checks/yard.js tools/shed-checks/picked.js docs/agents
git commit -m "A yard's wagons can be set down out on the line and are the line's; picked up there and brought back into an empty siding, they are the yard's again"
```

---
### Task 8: Trains that meet trains, and `tools/check-alone.sh`

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The helpers at the top of `tests/wagons.test.mjs`** (made in Task 2), which the tests below use: `STD`, `NARROW` and `BOTH` (what a vehicle's `gaugesM` says: nothing, narrow only, either); `stock(gaugesM, lengthM = 6, more)`, a stand-in vehicle; `world(maxLen, extra)` → `{ track, wagons, met, found }`, the test line with nothing standing on it, sections `maxLen` metres long at most, `extra` given to `buildWagons`; `train(track, name, label, alongM, gauges = [STD], { back, auto })`, a train with its front that far past a label, one vehicle for each of `gauges`; `step(w, trains, dt = 0.05)`, one step of the game in the order `src/main.js` makes it; `run(w, trains, seconds)`; `creep(w, P, way, pace, { seconds = 200, until })`, which works the regulator ahead (1) or back (-1) at about that pace until something stops the train, `until()` says so or the time is up, then brakes for ten seconds; `points(track, id)`, the points of that name; `blocksOf(t)`, the blocks under a train or a cut; `gapBehind(P, other)` and `gapAhead(P, other)`, metres from the train's tail or front to another; `near(a, b, what, by = 1e-6)`, that two numbers are that close.
- **And those of the yard's edge** (made in Task 6): `yardWorld()` → `{ track, shunt, met, wagons }`, the test line with its yard, no pilot in it and no wagons until a test puts a cut there with `shunt.addCut([…])`; `inSiding(w, cut, name, back = false)`, an engine in the test's hand in a yard siding, 12 m short of the cut that stands there, facing it or (`back`) with its tail to it; `onYard(t)`, is any of it on the yard's track; `onLine(t)`, is all of it on plain track of the line. `step` does not call `shunt.update(dt)`: a test that needs the yard's own clock calls it itself.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- **The page scripts' helper**, `tools/couple-checks/helper.mjs` (made in Task 4), taken in with `const h = await import('/tools/couple-checks/helper.mjs')`: `h.game` (the page's `window.game`); `h.locate(game.track, label, alongM)`; `h.standIn(lengthM, gaugesM)`, a vehicle with nothing to see; `h.frames(n = 8)`, wait for so many frames to be drawn; `h.points(id, mode)`, set points as the lever does (`'straight'`, `'branch'`, `'auto'`); `h.drive(t, v, max, done)`, drive a train by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds, true if it came about; `h.halt(t)`, brake to a stand; `h.checks()` → `{ failed, want(ok, what) }`, which collects what went wrong.
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `tools/couple-checks/danger.js`
- Modify: `src/wagons.js` (`meet`, and `under`, exported), `src/main.js` (`const under = t => {`, line 808; the comment and function `function struck() {`, lines 818 to 826; its two calls, in `const runOn = seconds =>`, line 827, and in the frame loop, line 857, `struck();`), `tools/run-world.mjs` (`const under = t => {`, line 95), `src/shunt.js` (line 294, `if (!hit.derailed) { hit.speed = v * 0.5; hit.derail(-out); }`; in `update`, line 357, `if (!engine) return;`, and line 366, `for (const t of wrecks) t.update(dt);`), `src/train.js` (the comment inside `derail`, line 1206, `// wheels. An accident (run into another train, or off at half as fast again as would tip it):`), `tests/wagons.test.mjs`, `src/changelog.js`, `docs/agents/track.md`, `docs/agents/checking.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `MEET`, `meeting(closing, accidents)` → `'couple'`, `'jolt'` or `'accident'` (Task 1); `Train.spanOf(other)` → `{ from, to, same }` on this train's route, or `null` (Task 2); `derail(out, accident, force)` (with `force`, a train whose `accidents` is off comes off too) and the meeting record `{ kind, by, into, speed, coupled }` given to `onMeet` (Task 4); the test helpers and the page scripts' helper above.
- Produces, from `src/wagons.js`: `under(train)` → a `Set` of the pieces under a train and any crossing one of them is part of. `src/main.js` and `tools/run-world.mjs` each have it word for word; both now import this one.
- Produces, in `wagons.meet(dt, trains)`: for every train with `danger` true (it has passed a signal at danger: `Train.passDanger`) that is on the rails, and every other train of `trains`:
  - **On its route** (`P.spanOf(O)` gives a stretch): ahead of its front or behind its tail, closing at 0.02 m/s or more, and no farther off than `MEET.gap + 0.3` and one step's travel. `meeting(closing, P.accidents)` judges it, `closing` being the speed of the one towards the other along the route. `'accident'`: each of the two that is on the rails keeps 0.4 of its speed and comes off, to opposite sides, the usual kind of derailment (`derailed.minor`), and names the other in `derailed.into`; a train whose `accidents` is off (the breakdown crane; an engine off an engine shed) stays on, and if it is `P`'s that are off nothing is an accident; `P.danger` ends. Otherwise buffers meet: whichever was moving faster closes up to `MEET.gap` (half a metre at most) and both stand. Nothing couples.
  - **Not on its route** (across it on a crossing): as `struck` in `src/main.js` did it: moving faster than 0.5 m/s, on a piece or a crossing the other is on, a vehicle within 7 m of one of the other's: it comes off, names the other, `danger` ends, and the train struck is not moved. Told as an `'accident'`.
  - The record is `{ kind, by, into, speed, coupled: 0 }`, `by` the one that was moving faster; not told under `MEET.tell`.
- `struck` in `src/main.js` is gone: this is the one place trains meet.
- In the yard a hard hit puts what was hit off the rails too, as on the line, if it is the yard's own (its wagons, or its pilot: `stock.has(hit)`). Anything else met there whose accidents are off (the crane, an engine off an engine shed) stays on, as today. The yard's own are put back on after 90 s whether or not the yard has a pilot.

**This changes play for one who couples nothing:** until now the wagons stayed on after a hard hit and only the train came off; now both are off, and the pilot stands until they are righted. It is one of the exceptions to the plan's first constraint; say so in the report.

**What stays as it is.** Two trains meet only when one has passed a signal at danger. (One other thing lets a second train into a section: the breakdown crane is let into a wreck's. It drives itself, slowly, and is not judged here.) A train that never passed one is not judged here (the signals keep it out; the yard and the wagons have their own meetings). And the kind of derailment is today's: `struck` has always called `derail` without `accident`, so a train that ran into another at 6.7 m/s at most came off upright, the small kind, whatever `docs/agents/track.md` and the comment in `derail` say; this task keeps what the game does and puts the two notes right.

- [ ] **Step 1: Write the failing tests.** In `tests/wagons.test.mjs`, the import with the others at the top, and the rest at the end:

```js
import { layout as THORNFIELD } from '../generators/thornfield-line.mjs';

test('a train taken past a signal at danger meets the train ahead: gently, buffers meet and nobody is off; too hard, both are off; with accidents off, neither', () => {
  for (const [pace, accidents, kind] of [[3, true, 'jolt'], [6.5, true, 'accident'], [6.5, false, 'jolt']]) {
    const w = world(200), O = train(w.track, 'O', 'east', 0, [STD, STD]), P = train(w.track, 'P', 'mid', 20);
    O.brake = 1; P.accidents = accidents;
    creep(w, P, 1, 3, { seconds: 300, until: () => P.waiting });
    assert.ok(P.waiting && P._blocker === O && gapAhead(P, O) > 20, 'held at the signal behind it');
    assert.equal(P.passDanger(), true);
    P.dir = 1; P.brake = 0;
    for (let i = 0; i < 4000 && !w.met.length && !P.derailed; i++) { P.throttle = P.speed < pace ? 0.6 : 0; step(w, [O, P]); }
    assert.equal(w.met.length, 1);
    const m = w.met[0];
    assert.ok(m.by === P && m.into === O && m.kind === kind && m.coupled === 0 && (m.speed > MEET.bump) === (pace > MEET.bump), `${m.kind} at ${m.speed}`);
    if (kind === 'accident') {
      assert.ok(P.derailed?.minor && O.derailed?.minor && P.derailed.into === 'O' && O.derailed.into === 'P');
      assert.equal(P.danger, false);
    } else {
      assert.deepEqual([P.derailed, O.derailed, P.speed, P.vehicles.length, O.vehicles.length], [null, null, 0, 1, 2]);
      near(gapAhead(P, O), MEET.gap, 'buffers to buffers', 1e-3);
      // pressing on moves nobody, and is not told again
      for (let i = 0; i < 200; i++) { P.throttle = 0.6; step(w, [O, P]); }
      near(gapAhead(P, O), MEET.gap, 'still', 0.05);
      assert.ok(w.met.length === 1 && !P.derailed && !O.derailed);
    }
  }
});
test('a train standing past a signal at danger is run into, from behind and head on: a jolt at 3 m/s, both off at 6', () => {
  for (const v of [3, 6]) for (const from of ['behind', 'ahead']) {
    const w = world(), P = train(w.track, 'P', 'mid', 60);
    P.brake = 1; P.danger = true; P.dangerIn.add(blockFor(P.path[P._at(P.s)].seg));
    // (the other is moved by the test, and asks for no section: nothing else lets a second train in here)
    const O = from === 'behind' ? train(w.track, 'O', 'mid', 30, [STD, STD]) : train(w.track, 'O', 'mid', 90, [STD, STD], { back: true });
    O.unsignalled = true;
    for (let i = 0; i < 400 && !w.met.length; i++) { O.speed = v; step(w, [O, P]); }
    assert.equal(w.met.length, 1);
    const m = w.met[0];
    assert.ok(m.by === O && m.into === P && m.kind === (v > MEET.bump ? 'accident' : 'jolt') && Math.abs(m.speed - v) < 0.2, `${from} at ${v}: ${m.kind} at ${m.speed}`);
    if (v > MEET.bump) assert.ok(P.derailed && O.derailed && P.derailed.into === 'O' && O.derailed.into === 'P');
    else {
      assert.ok(!P.derailed && !O.derailed && O.speed === 0);
      near(from === 'behind' ? gapBehind(P, O) : gapAhead(P, O), MEET.gap, `${from}: buffers to buffers`, 1e-3);
    }
  }
});
test('the crane, which never comes off, is run into too hard: the train that passed the signal is off and the crane is not', () => {
  const w = world(), P = train(w.track, 'P', 'mid', 60), O = train(w.track, 'Crane', 'mid', 90, [STD, STD]);
  O.accidents = false; O.unsignalled = true; O.brake = 1;
  P.danger = true; P.dangerIn.add(blockFor(P.path[P._at(P.s)].seg));
  for (let i = 0; i < 400 && !w.met.length; i++) { P.speed = 6; step(w, [O, P]); }
  assert.ok(w.met.length === 1 && w.met[0].kind === 'accident' && P.derailed?.into === 'Crane' && O.derailed === null);
});
test('across a crossing on the level, as before: the train that passed the signal is off, the one it struck is not moved', () => {
  const track = buildTrack(THORNFIELD);
  buildBlocks(track, locate(track, 'start'));
  const met = [], w = { track, met, wagons: buildWagons(track, { onMeet: m => met.push(m) }) };
  const O = train(track, 'O', 'crossWest', 8, [STD, STD]), stood = O.vehicles.map(v => v.position.clone());
  O.unsignalled = true; O.brake = 1;
  const P = train(track, 'P', 'crossSouth', -30);
  P.danger = true; P.dangerIn.add(blockFor(locate(track, 'crossSouth').seg));
  assert.equal(P.spanOf(O), null);
  for (let i = 0; i < 600 && !met.length && !P.derailed; i++) { P.speed = 3; step(w, [O, P]); }
  assert.equal(met.length, 1);
  assert.ok(met[0].kind === 'accident' && met[0].by === P && met[0].into === O && P.derailed?.into === 'O' && O.derailed === null && P.danger === false);
  O.vehicles.forEach((v, i) => near(v.position.distanceTo(stood[i]), 0, 'the train struck', 1e-6));
});
test('a hard hit in a yard puts its wagons off the rails too, and they are back on after a minute and a half, though nobody works there', () => {
  const w = yardWorld(), { shunt } = w;
  assert.ok(shunt.addCut([stock(), stock()]));
  const cut = shunt.cuts[0], P = inSiding(w, cut, 'P'), go = seconds => { for (let i = 0; i < seconds / 0.05; i++) { step(w, [P]); shunt.update(0.05); } };
  assert.equal(shunt.engine, null);
  for (let i = 0; i < 200 && !P.derailed; i++) { P.speed = 6; go(0.05); }
  assert.ok(P.derailed && cut.derailed, 'both off');
  assert.deepEqual([shunt.said, cut.derailed.selfRight, shunt.cuts.length, shunt.towed(P).length], ['Too fast to couple: off the road', MEET.righted, 1, 0]);
  go(80);
  assert.ok(cut.derailed);
  go(20);
  assert.equal(cut.derailed, null);
  // what is not the yard's own and has no accidents (the breakdown crane) stays on, as it always has
  const v = yardWorld(), O = new Train(v.track, [stock()], []), Q = new Train(v.track, [stock()], []), road = v.shunt.net.sidings[0], { net } = v.shunt;
  O.auto = false; O.accidents = false; O.brake = 1; Q.auto = false;
  net.setRoad(road);
  O.place(net.spot(road, net.roads[road].end - 6)); O.update(0);
  Q.place(net.spot(road, net.roads[road].end - 24)); Q.update(0);
  for (let i = 0; i < 200 && !Q.derailed; i++) { Q.speed = 6; step(v, [O, Q]); }
  assert.ok(Q.derailed && !O.derailed);
});
```

- [ ] **Step 2: Run it capped; the five new tests fail** (no meeting is told: `0` where `1` is wanted; and in the yard the wagons stay on).

- [ ] **Step 3: `src/wagons.js`.** Outside `buildWagons`:

```js
/** The pieces under a train, and any crossing one of them is part of. */
export const under = t => { const set = new Set(); for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) { set.add(t.path[i].seg); if (t.path[i].seg.crossing) set.add(t.path[i].seg.crossing); } return set; };
```

and in it:

```js
  /** Trains meeting trains: one that has passed a signal at danger, and whatever it comes up against or is come upon by. */
  function trainsMeet(dt, trains) {
    for (const P of trains) {
      if (!P.danger || P.derailed) continue;
      for (const O of trains) {
        if (O === P || P.derailed) continue;
        const span = P.spanOf(O), out = Math.sin(P.s) > 0 ? 1 : -1;
        if (!span) {
          // Not on its road: across it on a crossing. As it has been: off the rails, and the train struck is not moved.
          const mine = under(P);
          if (Math.abs(P.speed) > 0.5 && [...under(O)].some(seg => mine.has(seg)) && O.vehicles.some(b => P.vehicles.some(a => a.position.distanceTo(b.position) < 7))) {
            const speed = Math.abs(P.speed);
            P.derail(out); if (P.derailed) P.derailed.into = O.name; P.danger = false; P.dangerIn.clear();
            onMeet?.({ kind: 'accident', by: P, into: O, speed, coupled: 0 });
          }
          continue;
        }
        const ahead = span.from >= P.s - 1, gapM = ahead ? span.from - P.s : P.s - P.length - span.to;
        const vO = O.derailed ? 0 : O.speed * (span.same ? 1 : -1), closing = ahead ? P.speed - vO : vO - P.speed;
        if (gapM < -1 || closing < 0.02 || gapM > MEET.gap + 0.3 + closing * dt) continue;
        const kind = meeting(closing, P.accidents), mine = Math.abs(P.speed) >= Math.abs(vO), by = mine ? P : O, into = mine ? O : P;
        if (kind === 'accident') {
          for (const [t, o, side] of [[P, O, out], [O, P, -out]]) { if (!t.derailed) { t.speed *= 0.4; t.derail(side); } if (t.derailed && !t.derailed.into) t.derailed.into = o.name; }
          P.danger = false; P.dangerIn.clear();
        } else {
          // Buffers meet: whichever was moving closes up to a coupling's length, and both stand.
          const close = THREE.MathUtils.clamp(gapM - MEET.gap, -0.5, 0.5);
          if (mine) P.s += close * (ahead ? 1 : -1); else O.s += close * (ahead ? -1 : 1) * (span.same ? 1 : -1);
          P.speed = 0; P.throttle = 0; if (!O.derailed) O.speed = 0;
          by.update(0);
        }
        if (closing >= MEET.tell) onMeet?.({ kind, by, into, speed: closing, coupled: 0 });
      }
    }
  }
```

and `meet` calls `trainsMeet(dt, trains);` after it has looked for hidden cuts and before it looks at the standing wagons. Say in the file's header comment that trains meeting trains are judged here too, and only for one that has passed a signal at danger.

- [ ] **Step 4: Run `tests/wagons.test.mjs` capped; all pass but the one on the yard,** which Step 5 is for.

- [ ] **Step 5: `src/main.js`, `tools/run-world.mjs`, `src/shunt.js`, `src/train.js`.** In `src/main.js` take out `function struck() { … }` with the comment line above it (`// A train taken past a signal at danger has nothing to stop it: …`), `struck();` from `runOn` and `struck();` from the frame loop. `const under = …` above `gap()` goes too, and `under` is imported from `./wagons.js` beside `buildWagons`: `gap` and the page's own state still read it. In `tools/run-world.mjs` its own `const under = …` goes and the import from `../src/wagons.js` gains `under`. In `src/shunt.js` the hard hit becomes `if (!hit.derailed) { hit.speed = v * 0.5; hit.derail(-out, false, stock.has(hit)); }`, with a comment that the yard's own have no accidents of their own and are forced off here, and nothing else is. In its `update`, `if (!engine) return;` moves from above the booking to just below the two lines that right the wrecks:

```js
    const wrecks = [...stock].filter(t => t.derailed);
    for (const t of wrecks) t.update(dt);
    if (!engine) return;                           // (a yard nobody works: its wrecks are righted, and that is all)
```

  (Above it, with no pilot, nothing is ever booked, so the lines on the booking do nothing. The comment "A wreck in the yard lies until the gang has it back on…" stays above the first of the three.) In `src/train.js`, in `derail`'s comment, `An accident (run into another train, or off at half as fast again as would tip it):` becomes `An accident (off at half as fast again as would tip it, or into a turntable's pit):`.

  Run `tests/wagons.test.mjs` capped again; all pass.

- [ ] **Step 6: `PORT=8126 tools/check-alone.sh`.** Every line is `PASS`, the hard hit among them (`a hard hit on a cut is an accident as for any train`), and it exits 0. If that case still fails, `scratch/alone/yard.json` says what `hard` was: put it in the report and stop.

- [ ] **Step 7: The page script.** `tools/couple-checks/danger.js`, run as `PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'trains=2&crane=off&yard=off' tools/couple-checks/danger.js` (the first world, two trains; with no crane a train off the rails lies where it fell). With `h` the helper, `a = game.train` and `b` the other of `game.trains`, after `h.frames()`, noting each check that fails:
  1. `b` is taken in hand and braked to a stand (`Object.assign(b, { auto: false, throttle: 0, brake: 1 })`, then `game.run(60)`); `a` is driven at 12 m/s until it is held behind it (`h.drive(a, 12, 2400, () => a.waiting && a._blocker === b)`). Then `a.waiting`, and `a.passDanger()` gives `true`.
  2. Gently: `a` is driven at 3 m/s until a meeting is told or it is off (`h.drive(a, 3, 900, () => game.meetings.length > 0 || a.derailed)`); halt; frames. The last of `game.meetings` has `kind: 'jolt'`, `by` the name of `a`, `into` the name of `b`; neither is off the rails; `a.spanOf(b).from - a.s` is within 0.05 of 0.6; `a.danger` is still true.
  3. Too hard: `a` is backed 120 m at 3 m/s (200 s at most) and halted, so that it has room to get its speed up: from 60 m it met `b` at 4.7 m/s, barely over the 4 that counts as hard. That takes it back out of the section it had passed into, which ends `a.danger`; so it is driven ahead at 3 m/s until `a.waiting` again (300 s at most) and `a.passDanger()` is given again, and gives `true`. (If `a.danger` is somehow still true, that part is left out.) Then it is driven ahead at 6.5 m/s until it is off or two minutes have passed: it should meet `b` at about 6.5 m/s, and over 5 is asked. Then the last of `game.meetings` has `kind: 'accident'`; both are off the rails, each `derailed.minor`, `a.derailed.into` the name of `b` and `b.derailed.into` the name of `a`; `a.danger` is false.

  It returns `{ ok: !failed.length, failed, heldBy: <the name it was held behind>, gentle: { kind, gapM }, hard: { kind, off: [names], speed }, clashes: game.clashes }`. `ok` must be `true`. (`game.clashes` is not 0 here and is not asked to be: two trains buffer to buffer stand on one piece of track.) This script was written without a browser. If `a` is never held behind `b` in the time given (they may start on different lines), say so, and make the two meet another way: stand `b` 200 m ahead of `a` on `a`'s own route with `b.place(…)` and `b.update(0)`, as `tools/shed-checks/helper.mjs` stands a train.

- [ ] **Step 8: What is new.** In `src/changelog.js`, in the newest entry, which Task 7 began (its first line is about a yard's wagons), add the item `'Meet a train or a yard\'s wagons gently; too hard, and both come off'` (67 letters: the meeting of trains after a signal passed at danger and the hard hit in a yard, in one line, since an entry has three at most). Run `tests/changelog.test.mjs` capped: it passes.

- [ ] **Step 9: Notes.** `docs/agents/track.md`: in "A derailment and an accident are two things", the words `or running into a train after passing a signal at danger` come out of the sentence on accidents, and a sentence after it says that running into a train is judged by its speed (`meeting` in `src/couple.js`, from `meet` in `src/wagons.js`): buffers meet at 4 m/s or less, and above it both trains come off, the small kind. In "Passing a signal at danger", the sentence that begins ``While it lasts, `struck` in `src/main.js` `` is rewritten to say what the Interfaces above say, in three sentences (on its route, by the closing speed, both off above 4 m/s; across a crossing, as before, and the train struck not moved; told in `game.meetings`). In "Wagons on plain track", one sentence: trains meeting trains are judged in the same place. `docs/agents/checking.md`: in the sentence on `tools/check-alone.sh`, the words `(one case has failed since f537370: see known-gaps.md)` go; `tools/couple-checks/danger.js` and what it returns is added. `docs/agents/known-gaps.md`: the item that begins "`tools/check-alone.sh` fails one of its cases" is taken out; in "Trains collide only when the player has passed a signal at danger (`struck`)" the name becomes `meet` in `src/wagons.js`; in "Passing a signal at danger (2026-12-27)", `No automated test` becomes a pointer to `tests/wagons.test.mjs`, and `The train struck stands unharmed` becomes: met at 4 m/s or less nobody is harmed, above it both come off; in the item Task 4 wrote on engines off an engine shed ("have no accidents"), add that nothing comes off when one of them passes a signal at danger and meets a train, and that one run into by another train stays on; and add:
  - A hard hit on a yard's wagons or on its pilot puts them off the rails as well as the train, and the yard stands for 90 s (until 2026-12-28 the wagons stayed on). Anything else standing in the yard stays on if its accidents are off.
  - A train with its own driver that has buffered up to one standing past a signal at danger keeps pressing against it: it is stopped again every step, and goes on when the other draws away.
  - Running into a train after passing a signal at danger is the small kind of derailment for both, as it always was for the one; the notes said the grave kind until this was written. Which the user wants has not been asked.
  - A hard meeting of two trains has been made by tests in Node and by one script in the page (`tools/couple-checks/danger.js`); nobody has watched one.

- [ ] **Step 10: The whole suite capped** (the count of `figures.txt` and 46 more in all, 5 of this task; all pass), **the three worlds** (three lines, each `same`), **and the baseline** (27 PASS, no FAIL).

- [ ] **Step 11: Commit.**

```bash
git add src/wagons.js src/main.js src/shunt.js src/train.js src/changelog.js tools/run-world.mjs tests/wagons.test.mjs tools/couple-checks/danger.js docs/agents
git commit -m "Trains that meet after a signal passed at danger are judged by their speed, in the one place wagons are: buffers meet, or both are off; a hard hit in the yard puts the wagons off too"
```

---

### Task 9: Finding needs a train

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- **The page scripts' helper**, `tools/couple-checks/helper.mjs` (made in Task 4), taken in with `const h = await import('/tools/couple-checks/helper.mjs')`: `h.game` (the page's `window.game`); `h.locate(game.track, label, alongM)`; `h.standIn(lengthM, gaugesM)`, a vehicle with nothing to see; `h.frames(n = 8)`, wait for so many frames to be drawn; `h.points(id, mode)`, set points as the lever does (`'straight'`, `'branch'`, `'auto'`); `h.drive(t, v, max, done)`, drive a train by hand at about `v` m/s (negative: backing) until `done()` or for `max` seconds, true if it came about; `h.halt(t)`, brake to a stand; `h.checks()` → `{ failed, want(ok, what) }`, which collects what went wrong.
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Create: `tools/couple-checks/halcyon.js`, `tools/couple-checks/found.js`
- Modify: `src/main.js` (the comment that begins `// Engines waiting to be found (a layout's \`find\`)` and `const FIND_M = 40;`, lines 341 to 344; `const runOn = seconds =>`, line 827; the frame loop's `for (const t of trains) if (t.hidden && Math.min(t.lead.position.distanceTo(camera.position),`, lines 858 to 862), `tools/card-checks/collection.js` (lines 110 to 113, `game.rig.setMode('free');` to `await wait(1000);`), `src/layout.js` (its header, line 36, `//     find: [`), `generators/INSTRUCTIONS.md` (line 741, `` `find: [{ "loco": <pack id>, `` … `until the player comes within 40 m of it`), `src/changelog.js`, `docs/agents/engines.md` (line 227, `When the camera or the player's train comes within \`FIND_M\` (40 m) it is found`), `docs/agents/checking.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `comesUpon(train, places, reachM = FIND_M)` and `FIND_M` (40) from `src/couple.js` (Task 1); the finding of hidden cuts in `wagons.meet` (Task 2), and `game.wagons` in the page (Task 3); the page scripts' helper above.
- Produces: in the game, a hidden engine (a layout's `find`) is found when `comesUpon(o, t.vehicles.map(v => v.position))` for any train `o` of `trains`: one in the player's hand (not on Auto), not itself hidden, with a vehicle within 40 m of one of its vehicles. The camera is not asked. `game.run(seconds)` looks too, as the frame loop does. What happens when it is found is as before (`markFound`, the card, the note).
- For later plans: this is the test Plans 6 and 10 give to `markSeen` (`src/settings.js`), which nothing calls yet.

Today the frame loop finds an engine when the camera, or the lead vehicle of the train being followed (on Auto or not), is within 40 m of it. A waiting engine nobody has taken (`parked`) is on Auto, so it finds nothing; neither does a hidden one, so an engine hidden in front of a hidden wagon (Plan 7) gives nothing away.

- [ ] **Step 1: The page scripts, before the change.** Both use the helper (`const h = await import('/tools/couple-checks/helper.mjs')`) and wait `h.frames()` first.

  `tools/couple-checks/halcyon.js`, run as `PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/couple-checks/halcyon.js` (with `found=none` nothing found on the visit is kept):
  1. `const hid = game.trains.find(t => t.hidden)`: there is one, `hid.hidden === 'train-loco-gyro'`, and `game.listed()` does not hold it.
  2. The camera goes to it: `const p = hid.lead.position, from = p.clone(); from.x += 8; from.y += 5; from.z += 8; game.rig.teleport(from, p);`, then `await h.frames()`, `game.run(2)`, `await h.frames()`. `game.camera.position.distanceTo(p)` is under 40, and it is still hidden and in no list (`byCamera: !hid.hidden` must be `false`).
  3. A train in the player's hand on the through road beside the engine's siding, some 116 m off (on the siding itself it would never move: the hidden engine holds that section, and the train is held at a red signal): `const t = game.train`; its sections are let go as `tools/shed-checks/helper.mjs` lets them go in `stand` (`for (const b of [...t.owned, ...t.claims]) if (b.owner === t) b.owner = null; t.owned.clear(); t.claims.clear();`); `Object.assign(t, { auto: false, speed: 0, throttle: 0, brake: 1, dir: 1 })`; `t.place(h.locate(game.track, 'foundry', -90)); t.update(0);`. `game.run(1)`; frames: still hidden.
  4. It drives past, at 3 m/s: `h.drive(t, 3, 120, () => { foundAtM = nearest(); return !hid.hidden; })` comes about, `nearest` being how far the nearest of `t`'s vehicles is from `p` (measured there and not after the train has stopped, which takes it some 4 m nearer); `h.halt(t)`; frames. Then `game.listed()` holds it; `foundAtM` is between 36 and 40; `document.getElementById('drive').textContent` begins `You have found`; and `t` is not off the rails.

  It returns `{ ok: !failed.length, failed, engine: hid.name, byCamera, cameraM, foundAtM, note }`.

  `tools/couple-checks/found.js`, run as `PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/found.js`:
  1. `const W = game.wagons, cut = W.cuts.find(c => c.hidden)`: there is one (the open wagon at `west`), and `W.shown().length === 1`.
  2. The camera goes to it as above (`cut.lead.position`); frames, `game.run(2)`, frames: still hidden.
  3. `h.points('in', 'straight')`; `const t = game.train`; `h.drive(t, -4, 300, () => !cut.hidden)` comes about; `h.halt(t)`; frames. Then `W.shown().length === 2`, and the nearest of `t`'s vehicles was between 36 and 40 m from the wagon when it was found (measure in the `done` function, as it turns true).

  It returns `{ ok: !failed.length, failed, byCamera, foundAtM, shown: W.shown().length }`.

  Run both now. `found.js` gives `ok: true` already (hidden wagons have been found by `comesUpon` since Task 2: it is the check of that in the page). `halcyon.js` gives `ok: false`, with the camera's finding among `failed`. (With the finished code its steps 3 and 4 were played through in Node when this plan was amended: it starts 116.5 m off, finds at 39.2 m after 29 s, and that road comes no nearer to the engine than 4.6 m.)

- [ ] **Step 2: `src/main.js`.** Add `import { comesUpon } from './couple.js';` beside the import of `./wagons.js`. Delete `const FIND_M = 40;`, and make the comment above the `find` loop say `until a train in the player's hand comes within 40 m of it (comesUpon, src/couple.js): the camera finds nothing`. Before `const runOn = seconds =>`:

```js
// A hidden engine is found by a train in the player's hand that comes within 40 m of it, and by nothing else.
function find() {
  for (const t of trains) if (t.hidden && trains.some(o => comesUpon(o, t.vehicles.map(v => v.position)))) {
    markFound(t.hidden); t.hidden = false;
    cards.refresh();
    note = `You have found ${t.name}. It is yours to drive: pick it from the train list. From now on it lives at the engine shed.`; noteFor = 14;
  }
}
```

(the three lines inside are the frame loop's own, moved). In the frame loop the `for (const t of trains) if (t.hidden && Math.min(…) < FIND_M) { … }` block becomes `find();`; in `runOn`, `find();` goes after `for (const tr of trains) tr.update(0.05);`.

- [ ] **Step 3: `tools/card-checks/collection.js`** finds its engine with the camera, which no longer finds. Its four lines from `game.rig.setMode('free');` to `await wait(1000);` become: a train stood in the player's hand on the hidden engine's own road, near it, as `halcyon.js` stands one on the road beside (`const { locate } = await import('/src/layout.js');`, the sections let go, `Object.assign(…)`, `t.place(locate(game.track, 'halcyon', -15)); t.update(0);`), then `await wait(1000);`. (15 m along the road before the label puts the nearest vehicles 30.5 m apart, middle to middle, which is what is measured; from 25 m they are 40.4 m apart, and nothing is found.) Say in the file's header that the engine is found by a train.

- [ ] **Step 4: Run the page scripts.** `halcyon.js` and `found.js` as in Step 1: each `ok: true`. Then `PORT=8126 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/card-checks/collection.js`, and the same with `&yard=off`: each `{ ok: true, failed: [] }`.

- [ ] **Step 5: What is new, and what a layout says.** In `src/changelog.js`, in the newest entry, which Task 7 began and Task 8 added to, add the item `'Hidden engines are found by driving up to them, not by the camera'`; run `tests/changelog.test.mjs` capped. In `src/layout.js`'s header, `find`'s line ends `hidden from lists and map till a train the player is driving comes within 40 m of it (src/main.js)`; in `generators/INSTRUCTIONS.md`, `until the player comes within 40 m of it` becomes `until a train the player is driving comes within 40 m of it (looking at it with a camera does not find it)`, and the sentence on `standing` wagons that are `hidden` says the same.

- [ ] **Step 6: Notes.** `docs/agents/engines.md`: `When the camera or the player's train comes within \`FIND_M\` (40 m) it is found` becomes: when a train in the player's hand comes within `FIND_M` (40 m; `comesUpon` in `src/couple.js`), from any of its vehicles to any of the engine's; the camera does not find it, nor a train on Auto, nor another hidden engine; `game.run` looks as the frame loop does; hidden wagons are found by the same test (`src/wagons.js`); and `markSeen` is to be called by it (Plans 6 and 10). `docs/agents/checking.md`: `halcyon.js` and `found.js` and what each returns; in the sentence on `tools/card-checks/collection.js`, that its engine is found by a train stood near it. `docs/agents/known-gaps.md`: in "Finding Brass Halcyon and Amnesia (2026-12-27)", `found by flying the camera to it` becomes `found by a driven train coming within 40 m, and not by the camera (2026-12-28, tools/couple-checks/halcyon.js)`; and add:
  - An engine or a wagon is found through walls and hills: the test is distance alone, from the middle of a vehicle to the middle of another.
  - A hidden engine holds the section it stands in, so its signal is red, and a train of the player's held there is told whose it is (`held at a red signal: Brass Halcyon has the line ahead`) before it has been found. It was so before this change. (Plans 6 and 10 hide engines too.)
  - A train left standing in the player's hand finds what comes within 40 m of it with nobody at the regulator: only handing it back to its driver stops that.
  - Standing wagons are on no map and in no list, hidden or not: `hidden` on a cut changes only `wagons.shown()` (Plan 7 puts the flask wagon on the map).

- [ ] **Step 7: The whole suite capped** (the count of `figures.txt` and 46 more in all, none of this task; all pass), **the three worlds** (three lines, each `same`), **and the baseline** (27 PASS, no FAIL).

- [ ] **Step 8: Commit.**

```bash
git add src/main.js src/layout.js src/changelog.js generators/INSTRUCTIONS.md tools/couple-checks/halcyon.js tools/couple-checks/found.js tools/card-checks/collection.js docs/agents
git commit -m "A hidden engine is found by a train the player is driving, never by the camera; game.run looks for it too"
```

---

### Task 10: Checked, and the notes complete

**How things are run here** (in full in the plan's Global Constraints):
- "Run capped" is, for one file, `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, for the whole suite the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`, and for a script the same with `node <script>`. Never uncapped: a bare failing test once took all the machine's memory.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message; compare two trains, cuts or blocks with `assert.equal(a, b)` or `===`, never inside a list given to `assert.deepEqual`.
- **The count of tests:** `scratch/plan-2/before/figures.txt` holds how many the whole suite had before Task 1 changed anything (Task 1 wrote it; it is not written again). Each task says how many more there are at its end.
- **The "before" files:** `scratch/plan-2/before/default.json`, `scene-steelworks.json` and `scene-thornfield.json` are what `tools/run-world.mjs` printed for the three worlds before Task 1 changed anything. They are never made again: made from changed code they would hide the change. If one is missing, stop and say so.
- **"The three worlds"** below is this command, which must print three lines, each `same` (`wagons` and `met`, the two keys Task 3 gives the output, are looked at and taken out before it is compared):

```bash
for w in default scene-steelworks scene-thornfield; do systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs $w 1200 | node -e "const r=JSON.parse(require('fs').readFileSync(0,'utf8')); const ok=r.wagons.length===0&&r.met.length===0; delete r.wagons; delete r.met; process.stdout.write(JSON.stringify(r,null,2)+'\n'); if(!ok) process.exit(3)" | cmp - scratch/plan-2/before/$w.json && echo "$w same"; done
```
- The server for this checkout already runs on port 8126: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh`, `tools/check-alone.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- A still is `PORT=8126 tools/shot.sh <name> '<query>'`: it saves `scratch/shots/<name>.png` and `<name>.page.png` (the whole page, with the desk) and prints the train's state. Open the picture with the Read tool and say in the report what is in it; a still is not motion.
- A page script is `PORT=8126 tools/page-eval.sh '<query>' <script.js>`: it runs the file as the body of an async function in the loaded game and prints what it returns. A script waits eight animation frames after the page loads and after every `game.run`, before it reads anything (the desk is redrawn every sixth).
- The baseline is `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1` (about 25 minutes, nothing else on the browser, nothing in `src/` edited meanwhile). It passes when `grep -cE '^PASS' scratch/baseline-check.log` gives 27 and `grep -E '^FAIL' scratch/baseline-check.log` gives nothing. Never re-record it.
- Line numbers are hints, true at d0dce28: find each place by the text quoted with it. Commit at the end; never push.

**Files:**
- Modify: `AGENTS.md` (the item under "Checking your work" that begins `` - `tools/shed-checks/*.js` ``), and whatever of `docs/agents/track.md`, `docs/agents/checking.md` and `docs/agents/known-gaps.md` the steps below find wanting. Nothing in `src/` unless a check here finds a fault; if one does, say what it was, mend it with a test that fails first, and run everything in this task again.

**Interfaces:** none new. This task runs, on the finished code, every check the plan made, and the ones the notes say to run after such changes.

- [ ] **Step 1: The page scripts, one at a time.** Each prints `ok: true`:

```bash
PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/couple.js
PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/haul.js
PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-couple-test&stand=west,-60' tools/couple-checks/yard.js
PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'trains=2&crane=off&yard=off' tools/couple-checks/danger.js
PORT=8126 tools/page-eval.sh 'scene=scene-couple-test&stand=mid,20' tools/couple-checks/found.js
PORT=8126 PAGE_EVAL_TIMEOUT=300000 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/couple-checks/halcyon.js
PORT=8126 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/card-checks/collection.js
```

Put each one's return in the report. They are scripts, not eyes: say that nothing was watched moving.

- [ ] **Step 2: `PORT=8126 tools/check-alone.sh`.** Every line `PASS`; it exits 0.

- [ ] **Step 3: The engine shed.** How trains ask for sections has changed (`_signals`, the sight of wagons) and so has `src/yard.js`, so every script in `tools/shed-checks/` is run, as `docs/agents/checking.md` says:

```bash
mkdir -p scratch/plan-2/shed
for f in tools/shed-checks/*.js; do n=$(basename $f .js); PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-thornfield&trains=2' $f > scratch/plan-2/shed/$n.json 2> scratch/plan-2/shed/$n.err; echo "$n: $(grep -o '"ok": *[a-z]*' scratch/plan-2/shed/$n.json | head -1)"; done
```

A line for each script (seventeen with `picked.js`; `helper.mjs` is not one), each `"ok": true`. This takes a long while: nothing else on the browser meanwhile. A script that plays out with chance and fails once is run once more by itself; one that fails twice goes in the report with what it returned, and nothing in `src/yard.js` is changed to suit it without saying so.

- [ ] **Step 4: The worlds, with nothing drawn.** The three worlds once more: three lines, each `same` (what `tools/run-world.mjs` prints for them is what Task 1 recorded, but for `wagons: []` and `met: []`). And the test scene:

```bash
systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node tools/run-world.mjs scene-couple-test 600 > scratch/plan-2/couple-test.json; echo $?
```

It exits 0; in the file `clashes` is 0, `derailed` is empty, `met` is empty and `wagons` has two entries (two vehicles shown, one hidden), each in one block.

- [ ] **Step 5: The whole suite, capped.** The count is the one of `figures.txt` and 46 more (6 in `tests/couple.test.mjs`, 39 in `tests/wagons.test.mjs`, 1 in `tests/through.test.mjs`); all pass.

- [ ] **Step 6: `AGENTS.md`.** At the end of the item that begins `` - `tools/shed-checks/*.js` `` add exactly `` `tools/couple-checks/*.js` work the wagons on plain track.`` (If `figures.txt` says that `AGENTS.md` was over 29,500 bytes before this plan, add `` `tools/couple-checks/*.js`: wagons.`` instead.) Then `wc -c AGENTS.md`: it is under 30,000, and this plan has added less than 500 bytes to it (its two rows and three clauses are 486; `figures.txt` has the size before, and what other work has added since is not this plan's). Run `tests/agents-doc.test.mjs` capped: it passes. Read the layout table once: `src/couple.js` and `src/wagons.js` have their rows, the row for `generators/` names `couple-test-line.mjs`, and the row for `tests/` names couple and wagons.

- [ ] **Step 7: The notes, read through against the code.** `docs/agents/track.md`, "Wagons on plain track", must say, each in its own paragraph: the rules and `MEET`; what a cut is and what its marks do; a layout's `standing` and `shunt.pilot`; picking up; setting down; the edge of the yard; trains meeting trains; the test line, its labels and its sections. `docs/agents/checking.md` must name `tools/couple-checks/` and its six scripts (`couple.js`, `haul.js`, `yard.js`, `danger.js`, `found.js`, `halcyon.js`), the address each is run with and what it returns, and `tools/shed-checks/picked.js`. `docs/agents/known-gaps.md` must hold every item the tasks before this one listed (`git log -p --grep='wagon\|hidden engine\|Trains that meet' -- docs/agents/known-gaps.md` shows them being added), and one more, dated, that sums up what was and was not checked:
  - Wagons on plain track (the date): tested in Node (`tests/couple.test.mjs`, `tests/wagons.test.mjs`) and worked by scripts in the page on the test line, in the first world and at Thornfield's foundry. Never driven by hand: the Y key not pressed, the buttons clicked only by script, nothing watched moving, nothing heard. No world of the three has wagons standing on plain track; the only way one comes to stand there is out of a yard.

  Then `src/changelog.js`: its newest entry has this plan's three lines, and `tests/changelog.test.mjs` passes.

- [ ] **Step 8: The baseline.** 27 PASS, no FAIL.

- [ ] **Step 9: Commit.**

```bash
git add AGENTS.md docs/agents
git commit -m "Wagons on plain track: every check run on the finished code, and the notes complete"
```

---

## Decided in writing this plan

Each with what it costs if it is wrong.

1. **Where the rules are, and their shapes.** `src/couple.js`, pure: two constants (`MEET`, `FIND_M`) and four functions that take numbers and plain objects (`meeting(closing, accidents)`, `canCouple(a, b, seg)`, `setDownFault(segs)`, `comesUpon(train, places, reachM)`). `src/wagons.js` does the acting and asks them. *If wrong:* the mission's rules (Plan 5) want them elsewhere: one file with no three.js in it moves, and its tests with it.
2. **The speeds.** A quiet coupling at 2 m/s or less, a jolt up to 4 m/s, an accident above; the draw-up at 1.6 m/s. All but the 2 are the yard's figures today, and the yard now reads them from `MEET`. *If wrong:* numbers in one object. Some tests drive at paces written out (1.2, 3, 5.5, 6.5 m/s) and would want new ones.
3. **What a set-down cut is, and how blocks and signals see it.** A `Train` with no engine that owns no block and marks the pieces and blocks under it. The marks close a section to a train with its own driver and put its signal to red; a train in the player's hand is let in as if the section were empty, with nothing holding its speed; a train with its own driver already in the section stops 10 m short. *If wrong:* making a cut own its block is the alternative, and then nothing could go in to fetch it without passing a signal at danger; a speed limit for the driven train (the roadmap's "at a buffering pace") is a few lines in `_signals`, but then the game would be braking a driven train where no signal is at danger, which it does nowhere else.
4. **The roadmap's three risks.** *A cut that changes gauge behind an engine that does not:* `Train.join` and the train's own gauge code already do it; tests in Task 4 haul one over the changer behind a standard engine and one, set narrow, behind a narrow engine on to narrow-only track. *The timetable on a running line:* wagons left there stop every train with its own driver behind them until the player fetches them; accepted, written in the known gaps and in `generators/INSTRUCTIONS.md`; the mission sets wagons down where no timetabled train runs (roadmap, decision 10). *Tail only:* accepted, not confirmed (see "One thing the user has not confirmed").
5. **How "found by a train" is tested with no camera.** `comesUpon` has no parameter a camera could be given: Node tests give it trains and places. In the page, two scripts fly the camera to the hidden thing and see that nothing is found, then drive a train up and see that it is. *If wrong:* nothing; the old test is one line.
6. **The order of the tasks.** Standing wagons (Task 2) and what blocks make of them (Task 3) come before picking up (Task 4): a cut has to exist, and the signals have to know of it, before anything can couple to it. Meetings are in two: with wagons in Task 4, since a coupling is a meeting; with trains in Task 8, where `tools/check-alone.sh` is settled too. The edge of the yard (Tasks 6 and 7) was not in the roadmap when this was planned (it is now): without it no wagon in the three worlds can come to stand on plain track, and "pick up and set down wagons outside Sedgeby yard" could not be done. Tasks 2 and 3, and 6 and 7, were one task each until the scan before building found them too big for one worker; the first half of each leaves the game as it was. *If wrong:* the tasks depend on each other only in the order written.
7. **Only what was picked up is set down.** A train's own rake cannot be uncoupled (`picked` counts the vehicles that can). *If wrong:* `setDown` takes a number; the desk needs a way to ask for it.
8. **The yard keeps its own way of towing** (cuts that are trains of their own, at either end) and hands over at its edge, rather than being rewritten to `Train.join`. *If wrong:* two ways of coupling stay in the game for good; joining them is a rewrite of the yard's `meet`, its towing and the pilot's exchange with goods trains.
9. **A yard may have no pilot** (`shunt: { pilot: false }`), a new word in the layout format, used by the test line alone: its yard has one way in and a pilot waiting on it would shut every train in. *If unwanted:* the test line's yard needs a second way in, or the page script for the yard's edge is run in Sedgeby with the pilot at work.
10. **Running into a train after passing a signal at danger is the small kind of derailment, for both.** That is what the game does today for the one (`struck` never passed `accident`), though `docs/agents/track.md` and a comment in `derail` say the grave kind; the plan keeps the game and corrects the notes. Above 4 m/s both trains come off; one whose accidents are off (the crane, an engine off an engine shed) never. *If wrong:* `true` as the second argument in one line of `trainsMeet`, and the notes put back.
11. **A driven train is one not on Auto**, not the one the camera follows: an engine nobody has taken finds nothing and couples nothing, and a train left standing in the player's hand still finds what comes near it. *If wrong:* `comesUpon` is given the followed train alone, in two places.
12. **Wagons are on no map and in no list.** `hidden` on a cut changes `wagons.shown()` and nothing the player sees. Plan 7 puts the flask wagon on the map. *If wrong:* a mark on the map for each of `wagons.shown()`.
13. **The meeting record** is `{ kind, by, into, speed, coupled }`, kept as names in `game.meetings` (the last fifty) and given whole to `onMeet`. It is what Plan 9 judges a green load by. *If wrong:* it is made in three places in `src/wagons.js`.
14. **Three lines of changelog, in one entry:** the yard's wagons out on the line (Task 7), meetings gentle and hard, of trains and in a yard (Task 8), hidden engines found by driving (Task 9). Tasks 1 to 6 change nothing a player of the three worlds can come upon.
15. **A yard takes back a cut of any length, and its pilot leaves alone one over 37 m** (`CUT_MAX`), rather than the yard refusing it. *If wrong:* a long cut stands in its siding until the player fetches it, and the pilot has one road fewer.
16. **The crane counts wagons in the wreck's own section as the wreck.** *If wrong:* a crane's job that ends sooner than it should; one line in `src/train.js`.
17. **In a yard only the yard's own is forced off by a hard hit.** *If wrong:* the crane, or a shed engine, struck in a yard stays on, as today.
18. **Engines off an engine shed keep their `accidents: false`.** It is the shed's own choice (`src/yard.js`), and is written in the known gaps for Plan 9. *If wrong:* Plan 9 changes one line.

## Where the spec and the roadmap disagree

The spec governs.

- **Where wagons may be set down.** The spec says "on any plain track"; the roadmap says "anywhere but on points or a changer". Here: not on points, a gauge changer, a crossing or a turntable, and in a worked yard by the yard's own rule (an empty siding).
- **Blocks.** The roadmap's decision 10 said that a wagon set down holds no block, and its task on blocks spoke of "a road held only by wagons". Here it holds none and marks it, which gives both.
- **"At a buffering pace"** (roadmap, blocks). Nothing holds a driven train's speed in a section with wagons: the meeting judges how it arrives, as the spec's "buffer up slowly and couple" asks of the player.
- **"An accident for both"** (roadmap, meetings). The wagons are forced off though their `accidents` is off; a train whose `accidents` is off (the crane, an engine off an engine shed) stays on, as everywhere. It is the small kind of derailment for both (decision 10 above).
- **The roadmap's order** had picking up before the wagons a layout stands: not buildable in that order (decision 6 above).
- **"Pick up and set down wagons outside Sedgeby yard"** (roadmap, what the player can do when this lands) is true only through the yard's hand-over: no world has standing wagons, and coupling is at the tail.
- **"A train the player is driving"** (spec, Step 0) is read as a train not on Auto.
- **The baseline.** The roadmap's constraint reads as if `tools/baseline.sh` covered the steelworks; every item of it is of the first world. The steelworks and Thornfield are held by comparing what `tools/run-world.mjs` prints.
- **`markSeen`** is in `src/settings.js`. Nothing calls it; this plan leaves it so and gives Plans 6 and 10 the test (`comesUpon`).

(The roadmap's Plan 2 section, its decision 10 and its baseline constraint were put right when this plan was amended, 2026-12-28; the points above say what they had said.)

## Left for later plans

- **Plan 4:** every siding the mission uses is laid to be backed into; `generators/INSTRUCTIONS.md` now says why.
- **Plans 6 and 10:** call `markSeen` by `comesUpon`. A hidden engine holds the section it stands in: a driven train sent up its road is held at a red signal that names it before it is found, so a player must be able to come within 40 m on a road beside it, or the engine must stand where its section is not asked for.
- **Plan 7:** the flask wagon is a `standing` entry with `hidden: true` (and `gauge`, `facing` as needed), found through `onFound`; it should look the same from both ends, since a cut met from its far end is turned end for end; marks on the map from `wagons.shown()`.
- **Plan 9:** `onMeet` and `game.meetings` say every meeting: "struck standing" is a record whose `into` is a cut and whose `kind` is `'accident'`; a jolt is rough driving and no accident. Engines off an engine shed have no accidents at all (`accidents: false`, `src/yard.js`), so a judgement that waits for one misses every meeting they make: settle that first.

## Checked against the code

- At commit d0dce28 (branch `radium-mission-1`), 2026-12-28. Every anchor was read at a03b9d3 and looked for again at d0dce28, which moved only the line numbers in `src/main.js` (they are d0dce28's here). `src/main.js`, `src/mine.js`, `src/mine-look.js` and `src/daylight.js` were read as committed, since another agent was editing them.
- Everything this plan does to `src/train.js`, `src/signals.js`, `src/shunt.js`, `src/yard.js` and `tools/run-world.mjs`, and both new modules, was built as a prototype on a scratch copy of `src/`, and every test written out in this plan was run against it in Node, capped: 6 in `tests/couple.test.mjs`, 39 in `tests/wagons.test.mjs`, 1 in `tests/through.test.mjs`, all passing. The code blocks in the tasks are that prototype's code. The prototype is not in the repository.
- When the plan was amended (2026-12-28, at f3a8682) the code was built up task by task from this text on a copy of the committed `src/`, `tools/` and `tests/`, and the tests run at each step, capped: each task's new tests fail before its code and pass after it, with nothing of a later task, and `tests/gauge.test.mjs`, `breakdown`, `signals`, `through` and `run-world` pass. With all of it in, `tools/run-world.mjs` (1,200 s) prints for the three worlds what the committed code prints. Of each fault the scan found that a test could hold, the test was seen to fail with the fault put back. The changes to `src/main.js` were made there too, but only checked for their grammar (`node --check`).
- `tools/check-layout.mjs` passed the test line as written in Task 2. `generators/scene-couple-test.mjs`, written by the scan before building, gives the same bytes twice. `tools/run-world.mjs` on the three worlds, on today's code, exits 0 and prints the same twice.
- **Stated here and not checked**, because no browser was to be used when this was written: all seven page scripts (`couple.js`, `haul.js`, `yard.js`, `danger.js`, `found.js`, `halcyon.js`, `picked.js`), which were never run in a page and may want their waits and places moved (the scan played the logic of them in Node with the page imitated, and the places in `halcyon.js`, `collection.js` and `danger.js` are the ones that passed there); `tools/card-checks/collection.js` after its change; the stills; what `waits` and `?stand=` do to the engine on the test scene in the page; the desk's Couple and Set down buttons, read in the source only; that a helper for a page script can `import 'three'` (the page's import map has it; `tools/shed-checks/helper.mjs` imports only from `/src/`); `tools/check-alone.sh` (its failing case is expected to pass once the cut is forced off; not run); the shed checks; the baseline.
- Also not checked: the whole suite was not run; the swap of near and far models for standing wagons (Task 3); the state of `src/main.js` when Plan 1 has landed (places are named by their text); and `AGENTS.md` was 28,559 bytes at d0dce28.

## Self-review

**Spec coverage** (the roadmap's table of requirements):

| Requirement | Where |
|---|---|
| 31: a hidden engine is found only by a train the player drives | The rule in Task 1 (`comesUpon`); the game in Task 9; `halcyon.js` |
| 32: the same for "seen" | The same rule; nothing calls `markSeen` before Plan 6 (Task 9's notes say which test it is to use) |
| 69: pick up a standing wagon, and set one down, on any plain track | Tasks 2 to 5; out of a yard and back, Tasks 6 and 7 |
| 71, the coupling: on four-rail track the two gauges couple; over the changer the wheels change | Tests in Task 4; `haul.js` in Task 5 |
| 115: a script in the loaded game | `tools/couple-checks/`: six scripts, and `tools/shed-checks/picked.js` |
| 118: stills, opened and described | Tasks 3 and 4 (the siding by day and after dark, the desk's offer). Nothing new is modelled or lit in this plan |
| 133: a changelog line | Tasks 7, 8 and 9, one entry |

**Each line of Review Focus has its test:** 1, "a wagon that changes gauge stands standard on four rails unless the layout says narrow" in Task 2, "a wagon set narrow is still narrow when it is set down, on the narrow road and on four rails" in Task 5, and "wagons that face the other way couple all the same, each where it stood", "the piece under the train's tail decides who has rails" and "a wagon set narrow on four rails is fetched into the narrow road by a narrow engine; a standard engine takes one over the changer" in Task 4; 2, the three tests of Task 3 on a train with its own driver, "wagons set down across the end of a section close both sections" in Task 5, and "the breakdown crane comes to a train that came off against wagons from the wagons' side" in Task 4; 3, "too fast, both come off, and the wagons are back on in a minute and a half; with accidents off nothing comes off" and "met with the front, wagons stop the train and do not couple; an engine that does not couple takes nothing" in Task 4, the three tests of trains meeting and "a hard hit in a yard puts its wagons off the rails too" in Task 8, and `tools/check-alone.sh` in Tasks 8 and 10; 4, the seven tests of Task 6 and the two of Task 7 in `tests/wagons.test.mjs`; 5, Task 1's record, the comparison at the end of every task from 2 on, and Task 10.
**One promise has no test,** and Task 4's report says so: that a cut turned end for end forgets the changers under it (`strips = null`). That the frame loop swaps near and far models for standing wagons is looked at once, in Task 3, since no test in Node can hold it.

**One thing a step:** each step is one file's change, one run, or one script; the steps that run the suite, the three worlds and the baseline together do so because they are the same three commands at the end of every task.

**Names agree across tasks:** `MEET`'s nine figures, `meeting`, `canCouple`, `setDownFault`, `comesUpon`; `spanOf`, `_wagonsAhead`, `picked`, `derail(out, accident, force)`; `buildWagons`'s `stand`, `adopt`, `release`, `shown`, `update`, `meet`, `near`, `couple`, `setDown`, `said`; `shunt.letGo`; `under`; in `src/shunt.js` `uAt`, `handy`, `pilotIn`; the test helpers of Task 2 and `yardWorld`, `inSiding`, `onYard`, `onLine` of Task 6; the page helper's `game`, `locate`, `standIn`, `frames`, `points`, `drive`, `halt`, `checks`. Read through once more after the last task was written, and again when the plan was amended.

**Amended 2026-12-28,** before anything was built, by the rulings on the scan of this plan (`.superpowers/sdd/2026-12-28-radium-mission-2/progress.md`, F1 to F22): two tasks cut in two and all renumbered 1 to 10, ten tests added, and the faults the scan found in the yard, on the crane's errand and in the page scripts put right.

**Proportion:** the tests are written out in full because a task's reader sees nothing else; the code written out is what was prototyped and is not obvious from the interfaces (`spanOf`, the marks, `_wagonsAhead`, the meeting, `setDown`, the yard's take-back, `trainsMeet`). `setDown` is given twice on purpose: Task 5's is whole, and Task 6 replaces its body. The rest is said in words.
