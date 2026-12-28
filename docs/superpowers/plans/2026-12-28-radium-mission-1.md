# Radium Mission 1: Under the Hill Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A hill a scene marks `mine` is drawn as a mine: galleries, a chamber at every junction and caverns bigger than a bore, black by day until it is lit, with lamps, point levers that can be reached and cameras that go in with the train.

**Architecture:** A pure module, `src/mine.js`, turns the track under a mine's hill into one hollow shape, a field that says for any point how far it is from rock and how high the roof is over it. The shape is the union of three kinds of part: a gallery for each stretch of track, a cavern where the scene asks for one, a bay each side of every set of points for its lever. Because it is a union, a junction's chamber needs no rule of its own and no wall can stand on a track. `src/mine-look.js` draws the shape and its lamps; `src/tunnel.js` leaves a mine's lining to it. Darkness is not drawn: where the camera is underground, `underground()` in `src/daylight.js` replaces the day's light, and everything the game already does after dark (the head lamp's beam, lamps, lit windows) comes on by itself.

**Tech Stack:** three.js 0.188, plain ES modules, no build step. Tests: Node's runner, one file at a time under a memory cap. Stills: headless Chrome through `tools/shot.sh`; ImageMagick's `convert` to measure how dark one is.

**Spec:** `docs/superpowers/specs/2026-12-27-radium-mission-design.md` (approved), of which this is the first of ten plans: `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md` says what this one owns (its requirements 47, 49, 51, 103, 107, 113, 131). Read both, and `AGENTS.md`, `docs/agents/track.md`, `docs/agents/daylight.md`, `docs/agents/checking.md` and the end of `docs/agents/known-gaps.md` ("Left for the mine"), before starting any task.

## Global Constraints

- **Only a hill marked `mine` changes anything.** A scene with no such hill is drawn, lit and driven exactly as before: no new light in its scene, no change to its tunnels, levers, cameras or map. `scene-ashby-vale`, `scene-steelworks`, `scene-thornfield` and `scene-narrow-test` get no mine.
- **Never run `npm test` or `node --test` uncapped.** One file: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`. The whole suite: the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`. Below, "run capped" means this.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`. Never give `assert.ok` a train, a track or a mesh as its message.
- **Server:** start your own from this checkout, `node serve.mjs 8124`, in the background, and stop only that one. If 8124 is taken by a server you did not start, use 8127 and say so. `PORT=8124` goes before every tool below.
- **Baseline** (every task that changes `src/`): `PORT=8124 tools/baseline.sh check > scratch/baseline-check.log 2>&1`, read only with `grep -cE '^PASS' scratch/baseline-check.log` (27) and `grep -E '^FAIL' scratch/baseline-check.log` (nothing). Never re-record `scratch/baseline/` for this work: nothing here changes a world it holds.
- **Stills:** `PORT=8124 tools/shot.sh <name> '<query>'` saves `scratch/shots/<name>.png` and prints the train's state. Every query in this plan names its scene. Open each still with the Read tool and say in the report what is in it. How dark one is: `convert scratch/shots/<name>.png -colorspace Gray -format '%[fx:mean]\n' info:` (0 is black, 1 white). Stills are not motion: say what was not watched moving.
- `src/mine.js` is pure: it imports only `./layout.js` and `./gauge.js`, never three.js, never the DOM. It works in the world's `x` and `z` (`z` is minus the layout's `y`, as `segFrame` in `src/world.js` gives them) and in heights above the track datum (the world's `y` less `TRACK_Y`).
- `buildMines` must run in Node: no canvas and no `document` while it builds.
- A new limit or unchecked thing goes into `docs/agents/known-gaps.md` in the same commit. Nothing here is seen by a player of the three worlds, so `src/changelog.js` is not touched. `AGENTS.md` stays under 30,000 bytes (it is 26,304).
- Commit at the end of each task; never push. Python through `uv`; scratch files under `scratch/`.
- The spike's code (Task 1) is never merged, cherry-picked or copied from. Only its findings come back.

## Review Focus

1. **Points that lie across a mine's mouth** (the toe in the open, the heels under the hill, or the other way about): reported by `mineParts` as a problem that names the points, drawn without a wall on either road, and forbidden by the contract. Tests in Tasks 3 and 4.
2. **Two roads with a sliver of rock between them** (two narrow roads one track spacing apart are 4.59 m apart, and two bores are 4.5 m wide): reported by `thinRock`, never drawn across a track. Two standard roads at that spacing share one room and are not reported. Tests in Task 3.
3. **A scene with no mine, and a camera exactly at a mouth:** `underground(look, 0)` gives back the very object it was given, and from there to full depth nothing jumps. Tests in Task 5; the baseline in every task.
4. **A cavern the scene asks for where it cannot be** (a label the layout has not got; a place in the open; a place where the hill is lower than its roof): left out with a problem, and the rest of the mine still made. Tests in Task 3.
5. **Light changed while the game runs** (`game.mines.light(true)` and back): the lamps, the four real lights, the look and the map all follow, with nothing rebuilt. Tests in Tasks 6 and 9.

## Decisions made here

The design and the roadmap left these to this plan.

- **The test scene** is new, `scene-mine-test`, and not the narrow test line with more on it: forty tests measure that line's tunnel as it is.
- **What a scene says:** a hill's `mine: { name, caverns: [{ name, near, alongM, lengthM, halfM, crownM, lamp, glow }] }`. A cavern lies along the track, from `alongM` past its label for `lengthM`.
- **A plain gallery is exactly the bore** that `boreFor` gives its track (so what fits a tunnel fits a mine), with rock for brick.
- **A lever's bay** is a round of 1.6 m at each of the two places a lever may stand, so `src/levers.js` goes on choosing the side itself.
- **Depth** is how far the camera is from the nearest mouth, in a straight line, full at 25 m.
- **Lit** means: every lamp on, four real lights at the lamps nearest the camera, and a low warm light everywhere inside. Not a real light for each lamp.
- **A cavern with `lamp`** is always lit, whatever the mine is. **A cavern with `glow`** shows veins of that colour that the dark does not hide.
- **A mine's mouth** keeps the portal's wall that `src/tunnel.js` builds (it holds the hillside up), in rock, with a timber frame before it.
- **`?lit=1`** lights every mine for the visit. `game.mines.light(true)` does it from a script. The mission will do it for good (roadmap Plan 5).
- **The map** draws the first 25 m of a mine and no more until it is lit.

## File Structure

| File | Responsibility |
|---|---|
| `src/mine.js` (new) | The shape of a mine and its rules: parts, the field, mouths, depth, where lamps hang, which view a camera takes, who may throw a lever, what the map hides. Pure |
| `src/mine-look.js` (new) | Draws every mine of a scene: rock, floor, timbering, lamp fittings, ore veins, the mouth's curtains and daylight card, four real lights. `buildMines` |
| `src/daylight.js` | `underground(look, depth, lit)`: the light for a camera that far into a mine |
| `src/world.js` | `ground.mineAt(x, z)` |
| `src/tunnel.js` | Leaves the lining of a stretch under a mine to `src/mine-look.js`; its portal there is rock |
| `src/levers.js` | A lever stands where `LEVER` says; `watchLevers` asks whether a lever may be thrown from where the camera is |
| `src/cameras.js` | In a mine: the views that go in ahead of the train, and where a camera may be |
| `src/map.js` | A mine as a named place; what is not drawn until it is lit; `repaint()` |
| `src/main.js` | Wiring; `?stand=`, `?lit=1`; `game.mines` |
| `generators/mine-test-line.mjs` (new) | The test line and its land. Pure; the tests import it |
| `generators/scene-mine-test.mjs` (new) | Makes `packs/scene-mine-test/`, a scene in no list of worlds |
| `generators/INSTRUCTIONS.md` | A hill's `mine` |
| `tests/mine.test.mjs` (new), `tests/daylight.test.mjs` | Tests |
| `docs/superpowers/plans/2026-12-28-radium-mission-1-findings.md` (new) | What the spike found |

---

### Task 1: The spike (thrown away)

A trial to find out what a mine needs before any of it is built. It is hacked, not tested, and none of its code is kept. It ends when each question below has an answer, or after forty stills, whichever is first. Do not polish.

**Files:**
- On a branch that is never merged, `spike/mine`: anything.
- Create, on the working branch: `docs/superpowers/plans/2026-12-28-radium-mission-1-findings.md`
- Modify, on the working branch: this plan (Step 16 only)

**Interfaces:**
- Produces: the findings file, one section for each of Q1 to Q11 below, each with what was tried, the numbers, what the stills showed, and a last line beginning `Decision:`. Tasks 3 to 9 here, and the roadmap's Plans 3, 4 and 5, read it.

- [ ] **Step 1: A branch and a server.** Note the branch you are on. `git switch -c spike/mine`. Start `node serve.mjs 8124` in the background.

- [ ] **Step 2: The scene.** Copy `generators/scene-narrow-test.mjs` to `generators/scene-spike-mine.mjs`; change the pack id to `scene-spike-mine` and its hills to `[{ near: 'split', alongM: 0, radiusM: 80, heightM: 40 }]`; run `node generators/scene-spike-mine.mjs`. (Probed: with this hill the labels `stub`, `bend`, `split`, `deep`, `deepEnd` and `spur` and three of the four buffers are in tunnel, and `fork`, `four`, `ch` and `std` in the open. `split` is the narrow points, `NSW36R`; `stub` is four-rail track in the standard bore.)

- [ ] **Step 3: A way to stand the train.** In `src/main.js` after the line `if (params.get('drive')) …` (line 377), hack `?stand=<label>,<alongM>`: `train.place(locate(track, label, Number(along) || 0))`, then `auto: false`, `speed: 0`, `brake: 1`. Every still below uses `scene=scene-spike-mine&time=12&step=0` unless it says otherwise.

- [ ] **Step 4: Q1, what is wrong at points under a hill today.** Stills: `stand=split,-12&cam=cab`; `at=split,-10,0,2.5,0,0` (the free camera on the track 10 m before the toe, looking along it); `at=split,14,0,2.5,180,0` (beyond the heels, looking back). Record what stands on each road.

- [ ] **Step 5: Q2, one hollow shape.** In `src/tunnel.js`, skip the lining of every stretch under this hill, and draw instead a crude mesh by marching squares on a 0.75 m grid over `min over every track sample of (distance - boreFor(seg).half)`: a floor, a flat roof at the bore's crown, walls on the boundary, faces turned inwards only. The same three stills. Record: does it read as a chamber; is the nose between the roads right; how many triangles (for the spike, add `renderer` to `window.game` in `src/main.js`; read `game.renderer.info.render.triangles` with the mesh shown and hidden, from a script through `tools/page-eval.sh`). If it does not read as rock or cannot be made to close, try instead a second lining profile widened at the points and swept, and record which is kept.

- [ ] **Step 6: Q3, a cavern.** Add to the field a part 20 m long about `deep`, 8 m to each side, its roof at 10 m. Stills from inside (`at=deep,0,0,2.5,0,0`, `at=deep,0,2.5,2.5,90,0`: keep within 3 m of the track and under 6 m, or `_aboveGround` in `src/cameras.js` lifts the camera over the hill; for one from the cavern's side, hack that too). Record: does the land or the hill's skin show inside; does daylight leak in anywhere.

- [ ] **Step 7: Q4, black inside.** Hack `src/main.js`: where the camera is under the hill (`ground.at` gives `tunnel` and the camera is below `top`), give `sky.update` a look with `hemiPower`, `lightPower`, `env` and `sky` at 0, `fog` black and `dark` 1, and set `scene.fog.near` and `far` to 6 and 70. Stills at noon, and the mean of each:
  - (a) the free camera 40 m inside with no train near: expect a mean under 0.01;
  - (b) `stand=split,-12&cam=cab`: the arc lamp lights the chamber by day; expect rock in the still and a mean over 0.03;
  - (c) from outside, 30 m before the mouth, looking in: how dark is the mouth (the mean of a crop of it, `convert … -crop WxH+X+Y …`); then with five black planes 3 m apart inside the mouth, each `opacity: 0.32`, `side: THREE.FrontSide`, facing out; then with the rock's colour halved for 20 m;
  - (d) from 20 m inside, looking out: is the mouth a black hole; then with a plane just outside it, facing in, of the hour's `horizon` colour, `fog: false`;
  - (e) the free camera 2 m, 10 m and 25 m inside, with the look blended by distance from the mouth: is there a step anywhere.
  Record which of these is needed.

- [ ] **Step 8: Q5, how far the lamp carries.** (b) again with `scene.fog.far` at 40, 70 and 120. Record the one at which the gallery ahead goes "into the dark" and the chamber is still read.

- [ ] **Step 9: Q6, lamps.** Add four `THREE.PointLight`s (`0xffb060`, distance 38, decay 1.6) at the four lamp places nearest the camera, a small unlit bulb mesh at a place every 22 m along each road, and `hemiPower` 0.2, 0.32 and 0.45 in the look underground. Stills of a gallery and of the cavern at each. Then the cost: a script through `tools/page-eval.sh` that times 300 drawn frames (from one `requestAnimationFrame` to the next; `game.run` draws nothing, so timing it says nothing) with none, four and eight such lights in the scene. Record the look chosen and the frame times.

- [ ] **Step 10: Q7, levers.** Where does the lever of `split` stand today (a still from `at=split,-6,0,2.5,0,-10`)? Add to the field a round of 1.6 m at 2.7 m to each side of the toe and 1 m behind it. Stills from the cab at 12 m and 6 m. Record: is it seen in the beam; is the bay big enough; does the P key throw it (`game.train`'s state before and after, by script).

- [ ] **Step 11: Q8, cameras.** With the train at `split,-12` and again at `deep`: one still for each of `cam=chase`, `front`, `cab`, `tail`, `trackside`, `side`, `wheels`, `heli`, `circle`, `orbit`. Record for each: the train, rock, black, or the hilltop. Then hack the pose `front` takes in a tunnel (`src/cameras.js`, `bored`) to 9 m ahead for every mode but `cab` and `tail`, and take them again, and once on the curve (`stand=bend,10`). Record which modes should take it, and the distance.

- [ ] **Step 12: Q9, what fits.** A Node probe under `scratch/` (run as `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0 timeout -s KILL 60 node scratch/<probe>.mjs`): for boxes 2.2, 2.4, 2.6 and 2.8 m wide, 3.4, 3.8 and 4.2 m high above the rails and 5, 6 and 7.5 m long, standing as a chord on an `NR36` curve, the least room to `boreProfile` of the narrow bore, by the method of the test "Brass Halcyon, as built, stays inside the narrow bore all round a radius-36 curve" in `tests/gauge.test.mjs`. Record the table, and the biggest box with 0.3 m to spare: that is the mine loading gauge.

- [ ] **Step 13: Q10, the mouth from afar.** With one lamp 15 m inside the mouth: the free camera 300 m off, looking at the mouth, at `time=12` and `time=21.5`. Record whether a light is seen, and what would make it seen (a halo, the mouth's heading).

- [ ] **Step 14: Q11, the map.** `menu=map` and look at `scratch/shots/<name>.page.png`. Record what the map shows of the hill and what is under it.

- [ ] **Step 15: Write the findings** to `scratch/spike-findings.md` (not tracked, so it survives the change of branch). Commit the spike on its branch (`git add -A && git commit -m "Spike: a mine under the test line's points (not for merging)"`), then go back: `git switch <the branch noted in Step 1>`. Move the file to `docs/superpowers/plans/2026-12-28-radium-mission-1-findings.md`.

- [ ] **Step 16: Amend this plan.** Each of Tasks 3 to 9 has a line "If the spike found otherwise". For each, compare the finding with what the task assumes and rewrite the task where they differ: its values first, its approach only where the line says so. Add at the top of the findings file a list of what was changed here. In `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md`, under "The spike, and what it decides", add one line for each later plan with the figure it now has (junction spacing, gallery spacing, cavern sizes, the lamp count, the mine loading gauge, the views).

- [ ] **Step 17: Commit.** `git add docs/superpowers/plans && git commit -m "What the mine spike found, and the plan as it now stands"`

---

### Task 2: A mine in the scene, and a line to try it on

**Files:**
- Create: `generators/mine-test-line.mjs`, `generators/scene-mine-test.mjs`, `packs/scene-mine-test/` (by running the generator), `tests/mine.test.mjs`
- Modify: `src/world.js` (the comment above `makeGround`, lines 447 to 458, and its `return`, line 785), `src/main.js` (after line 377; the list of options at its top), `generators/INSTRUCTIONS.md` (the `hills` entry, lines 897 to 905), `docs/agents/urls.md`, `docs/agents/checking.md`

**Interfaces:**
- Produces, from `generators/mine-test-line.mjs`: `layout` and `terrain`, exactly as below.
- Produces, on what `makeGround` returns: `mineAt(x, z)`, the first entry of `ground.hills` that has a `mine` and whose outline holds the point (`h.w(x, z) < 1`), or `null`.
- Produces, in the scene format: a hill's `mine: { name, caverns: [{ name, near, alongM, lengthM, halfM, crownM, lamp?: true, glow?: '#rrggbb' }] }`.
- Produces: `?stand=<label>[,<alongM>]`: the first train stands with its front that far past the label, at rest, under the player's hand. (An engine that changes gauge, stood on four-rail track, is on standard gauge, as `docs/agents/known-gaps.md` has it under "Left for the mine": a script that drives on to narrow-only track starts before the changer, as Task 10's does. For a still it does not matter.)

The line (compiled and probed on 2026-12-28: no fault, every end joined, the tunnel beginning 1 m short of the label `mouth`, the hill 13.7 m and 15.6 m over the datum at the lowest place of each cavern):

```js
// The mine test line: a standard road, a charging road beside a four-rail exchange siding, a gauge
// changer, the way into a mine, a lit first cavern, two junctions, two dead ends and an ore cavern.
// Pure: the tests import it. generators/scene-mine-test.mjs makes it a scene pack.
export const layout = {
  runs: [
    { at: [0, 0, 27], pieces: 'BUF@b S16*3 S16:start S16*6 SW144L:steam S16*2 S16:stdEnd' },
    { from: 'steam.branch', pieces: 'RS144R S16*13 S16:steamRoad S16*4 BUF' },
    { from: 'stdEnd.b', gauge: 'both', pieces: 'CH16:ch S16*4 SW144R:mine S16*5 S16:exchange S16*4 BUF' },
    { from: 'mine.branch', gauge: 'both', pieces: 'RO144R S16*16 S16:mouth S16*4 S16:canary S16*2 S16:railEnd' },
    { from: 'railEnd.b', gauge: 'narrow', pieces: 'S16*2 NSW36L:j1 S16*3 NR36R*2 S16*5 NSW36R:j2 S16*6 S16:ore S16*5 BUF' },
    { from: 'j1.branch', gauge: 'narrow', pieces: 'S16*2 NR36L*2 S16*5 S16:lost BUF' },
    { from: 'j2.branch', gauge: 'narrow', pieces: 'S16*2 NR36R*3 S16*4 S16:worked BUF' },
  ],
  stops: [],
  trains: [{ name: 'Brass Halcyon', service: 'light', locos: ['train-loco-gyro'], rake: [], at: 'start' }],
};
export const terrain = {
  reliefM: 6, grass: '#78a45b', sizeM: [1000, 1000],
  hills: [{ near: 'j2', alongM: -14, offsetM: 0, radiusM: 150, heightM: 44, mine: { name: 'Test level', caverns: [
    { name: 'first', near: 'canary', alongM: -14, lengthM: 26, halfM: 7, crownM: 9, lamp: true },
    { name: 'ore', near: 'ore', alongM: -14, lengthM: 34, halfM: 9, crownM: 11, glow: '#ffb060' }] } }],
};
```

`generators/scene-mine-test.mjs` is `generators/scene-narrow-test.mjs` over again: the same survey peg, `save('scene-mine-test', 'Mine test line', input, { layout, terrain, scatter: [], along: [], place: [] })`.

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { test } from 'node:test';
import assert from './assert.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { locate } from '../src/layout.js';
import { buildTrack, makeGround, segFrame } from '../src/world.js';
import { narrowOnly, carries } from '../src/gauge.js';
import { buildBlocks } from '../src/signals.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { WORLDS } from '../src/worlds.js';
import { layout as LINE, terrain as LAND } from '../generators/mine-test-line.mjs';

/** A line and its land, as the game makes them. */
const world = (layout = LINE, terrain = LAND) => { const track = buildTrack(layout); return { track, ground: makeGround(track, [], terrain) }; };
/** A place set out from a label: that far along, that far to the right. */
const at = (track, label, along = 0, off = 0) => { const l = locate(track, label, along), f = segFrame(l.seg, l.d, l.dir, {}); return { x: f.pos.x + f.side.x * off, z: f.pos.z + f.side.z * off }; };

test('the mine test line is sound, by the tool a layout author runs', () => {
  const run = spawnSync(process.execPath, ['tools/check-layout.mjs', 'generators/mine-test-line.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /every end is joined/);
});
test('it is a scene pack in no list of worlds, and the pack holds the line and its hill as they are now', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-mine-test/manifest.json', import.meta.url), 'utf8'));
  assert.equal(pack.kind, 'scene');
  assert.deepEqual(pack.scene.layout, LINE);
  assert.deepEqual(pack.scene.terrain.hills, LAND.hills);
  assert.equal(WORLDS.some(w => w.id === 'scene-mine-test'), false);
});
test('the yard is in the open, everything narrow is under the hill, and the tunnel begins at the mouth', () => {
  const { track, ground } = world(), tunnel = p => ground.at(p.x, p.z, {}).tunnel;
  for (const l of ['start', 'steam', 'ch', 'mine', 'exchange', 'steamRoad']) assert.equal(tunnel(at(track, l)), false, l);
  for (const l of ['canary', 'railEnd', 'j1', 'j2', 'ore', 'lost', 'worked']) assert.equal(tunnel(at(track, l)), true, l);
  for (const seg of track.segments.filter(narrowOnly)) for (const d of [0, seg.len / 2, seg.len]) { const p = segFrame(seg, d, 1, {}).pos; assert.equal(ground.at(p.x, p.z, {}).tunnel, true, seg.piece); }
  for (const seg of track.segments.filter(s => !carries(s, 'narrow'))) { const p = segFrame(seg, seg.len / 2, 1, {}).pos; assert.equal(ground.at(p.x, p.z, {}).tunnel, false, seg.piece); }
  assert.equal(tunnel(at(track, 'mouth', -3)), false);
  assert.equal(tunnel(at(track, 'mouth', 3)), true);
});
test('the charging road lies beside the exchange siding, one track spacing off', () => {
  const { track } = world(), a = at(track, 'exchange'), b = at(track, 'steamRoad');
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 4.592) < 0.01);
});
test('a hill says it is a mine, and the ground knows which mine a place is under', () => {
  const { track, ground } = world(), [hill] = ground.hills, ore = at(track, 'ore'), start = at(track, 'start');
  assert.equal(hill.mine.name, 'Test level');
  assert.equal(ground.mineAt(ore.x, ore.z), hill);
  assert.equal(ground.mineAt(start.x, start.z), null);
  const { mine, ...plainHill } = LAND.hills[0], plain = world(LINE, { hills: [plainHill] });
  assert.equal(plain.ground.mineAt(ore.x, ore.z), null);
  assert.equal(world(LINE, {}).ground.mineAt(0, 0), null);
});
const stock = gaugesM => buildPackVehicle({ id: 'test-both', kind: 'train', train: { lengthM: 6, gaugesM } }, new THREE.Group());
test('driven by hand with the points set, an engine that changes gauge comes to rest in the ore cavern, and backs out holding nothing of the mine', () => {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'));
  for (const [id, way] of [['mine', 'branch'], ['j1', 'straight'], ['j2', 'straight']]) { const sw = track.switches.find(s => s.id === id); sw.mode = sw.state = way; }
  const t = new Train(track, [stock([1.435, 0.861])], []);
  t.service = 'light'; t.auto = false;
  t.place(locate(track, 'start', 5)); t.update(0);
  const within = new Set(track.segments.filter(narrowOnly).map(seg => seg.block));
  assert.equal(within.size, 1);                         // all the mine's narrow track, its points and their roads: one section, one train
  const been = new Set(), run = s => { for (let i = 0; i < s * 20; i++) { t.update(0.05); for (const seg of t.standsOn()) been.add(seg); t.throttle = Math.abs(t.speed) < 2 ? 0.3 : 0; } };
  run(300);
  assert.ok(been.has(track.labels.ore.at.seg) && t.speed === 0 && !t.derailed, t.status);
  assert.equal(t.vehicles[0].userData.gauge, 'narrow');
  assert.ok(track.labels.lost.at.seg.block.owner === t);        // in the ore cavern it holds the dead ends too
  t.dir = -1; run(300);
  assert.ok(!t.derailed && t.standsOn().every(seg => !carries(seg, 'narrow')), t.status);
  assert.equal(t.vehicles[0].userData.gauge, 'standard');
  assert.equal(track.labels.ore.at.seg.block.owner, null);
});
```

(The points are set before the train is placed: a train lays its route when it is placed, and a lever thrown afterwards needs `reroute()`, as the lever's handler in `src/main.js` does. Run as a probe on 2026-12-28, the body of the last test took the engine in within 180 s and out within 190 s; the 51 narrow-only pieces of the line are one block of kind `plain`, which is not the four-rail track's.)

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: FAIL, `generators/mine-test-line.mjs` cannot be found.
- [ ] **Step 3: Implement.** The line; the generator, then `node generators/scene-mine-test.mjs`; `mineAt` in `makeGround`; `?stand=` in `src/main.js`, with a line in the list of options at its top.
- [ ] **Step 4: The contract.** In `generators/INSTRUCTIONS.md`, at the `hills` entry: what `mine` is and each key of a cavern; that a hill with `mine` may stand over points and over narrow-only and four-rail track, and still not over a stop, raised track, a yard or a shed; that a mine has one mouth, on plain track, with no points within 15 m of it either way (all the narrow-only track of a mine is one section that holds one train, so a second mouth would let two trains in to stand facing each other); that a cavern lies wholly where the hill stands at least 4 m over its `crownM`; and that two roads of a mine which do not meet at points keep either under one bore's width apart or at least 1.2 m of rock between them, or lie in one cavern.
- [ ] **Step 5: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 6: Look.** `PORT=8124 tools/shot.sh mine-yard 'scene=scene-mine-test&at=exchange,0,14,8,90,-20&time=12'` and `mine-in 'scene=scene-mine-test&stand=j1,-10&cam=cab&time=12&step=0'`. The first shows the three roads of the yard and the mouth; the second is inside two brick linings that cross, as today (the mine is not drawn yet). The printed state of the second has the engine at rest.
- [ ] **Step 7: Notes.** `docs/agents/urls.md`: the scene's address and its labels (`start`, `steam`, `stdEnd`, `steamRoad`, `ch`, `mine`, `exchange`, `mouth`, `canary`, `railEnd`, `j1`, `j2`, `ore`, `lost`, `worked`), and `?stand=`. `docs/agents/checking.md`, beside the gauge test line: this one, `node tools/check-layout.mjs generators/mine-test-line.mjs`, and that the pack is made again with `node generators/scene-mine-test.mjs` after the line changes.
- [ ] **Step 8: Baseline.**
- [ ] **Step 9: Commit.** `git commit -m "A hill may be a mine; the mine test line (scene-mine-test); ?stand= stands the first train at a label"`

---

### Task 3: The shape of a mine

**Files:**
- Create: `src/mine.js`
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `pose`, `locate` from `src/layout.js`; `ground.mineAt` (Task 2); `boreFor` from `src/tunnel.js` (passed in, not imported).
- Produces, from `src/mine.js`:
  - `LEVER = { out: 2.7, back: 1 }`: how far to the side of a toe, and how far behind it, a lever stands.
  - `MINE = { step: 1, bay: 1.6, ease: 6, thin: 1.2, run: 5, grid: 0.75, rough: 0.3, sets: 6, lampEvery: 22, deep: 25, grace: 1, out: 6, ahead: 9, eye: 3.1 }`.
  - `ARCH = [[0, 0], [0.28, 13 / 19], [1, 1]]`: how far up from the springing to the crown the roof is, against how far in from the wall in half-widths; straight between the three. It is the bore's own arch (`boreProfile` in `src/tunnel.js`).
  - `mineParts(net, def, { covered, within, boreFor })` → `{ parts, mouths, problems }`. `def` is a hill's `mine`. `covered(x, z)`: is the track there in a tunnel. `within(x, z)`: is the place under this mine's hill.
    - A part is `{ kind, line, halves, spring, crown, name?, lamp?, glow?, seg?, d0?, d1? }`: `line` is `[[x, z], …]` a point every `MINE.step`, both ends in; `halves` the half-width at each point.
    - `'gallery'`: one for each unbroken run of a segment that is `covered` and `within`, with `seg`, `d0`, `d1` and the three figures of `boreFor(seg)`. Where a run ends at a mouth its line goes straight on `MINE.out` beyond it.
    - `'cavern'`: one for each of `def.caverns`: the line is `locate(net, near, alongM + m)` for `m` from 0 to `lengthM`; its half-width eases from the bore's at each end to `halfM` over `MINE.ease`; `crown` is `crownM` and `spring` 0.55 of it.
    - `'bay'`: two for each set of points whose toe is `covered` and `within`: one point, `LEVER.out` to each side of the toe and `LEVER.back` behind it, half-width `MINE.bay`, spring and crown the toe's bore's.
    - `mouths`: `[{ x, z, tx, tz }]`, where a gallery meets the open, `(tx, tz)` pointing out.
    - `problems`: strings. A cavern whose label the layout has not got, or any point of whose line is not `covered` and `within`, is left out, with `cavern "<name>": …`. Points with the toe on one side of a mouth and any of either leg on the other give `points "<id>" lie across the mouth`. Nothing throws.
  - `mineField(parts, mouths = [])` → `{ sd, roof, inside, holds, box }`:
    - `sd(x, z)`: metres to the nearest wall, negative in the open: the least over the parts of (distance to the part's line, less its half-width there). The distance is to the line's spans, not to its points, and the half-width is read between the two ends of the span (measured to the points alone, a wall would bulge between them and the tests of the bore fail). A point outside a mouth's plane, within 8 m of the mouth, is rock: there `sd` is no less than how far outside the plane it is.
    - `roof(x, z)`: the roof over the datum, 0 in rock: the greatest over the parts that hold the point of `spring + (crown - spring) * arch(how far in from that part's wall / its half-width)`.
    - `inside(x, y, z, keep = 0.4)`: in the open, `keep` clear of wall, floor and roof.
    - `holds(x, y, z)`: is a camera here in the mine, with `MINE.grace` to spare: `sd <= MINE.grace`, `y >= -1`, and `y` no more than 2 m over the roof there (taken as 6.5 where there is none).
    - `box`: `{ x0, x1, z0, z1 }` round every part.
    - It must not walk every point of every line for each question: keep the points in buckets (16 m squares).
  - `depthAt(field, mouths, x, z)` → 0 where `sd > MINE.grace` or there is no mouth; else the distance to the nearest mouth over `MINE.deep`, at most 1.
  - `thinRock(parts, field)` → `[{ x, z, lengthM }]`. A place on a gallery's line is thin if, going out from either side of its bore (from its half-width to `MINE.thin` beyond that, in steps of 0.02 m), there is rock and then open ground again. Thin places that follow one another (in the order of the parts, each within 1.5 m of the last) make a run, and each run of `MINE.run` metres or more is given once, at its middle. A gallery is one piece of track, so a run goes on from one part into the next. (The nose between the two roads of a junction is thin for about 3 m, and so is not given.)

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { boreFor, boreProfile } from '../src/tunnel.js';
import { LEVER, MINE, mineParts, mineField, depthAt, thinRock } from '../src/mine.js';

/** The mine of a line and its land: its parts, mouths, problems and field. */
function mineOf(layout = LINE, terrain = LAND) {
  const { track, ground } = world(layout, terrain), [hill] = ground.hills;
  const env = { covered: (x, z) => ground.at(x, z, {}).tunnel, within: (x, z) => ground.mineAt(x, z) === hill, boreFor };
  const made = mineParts(track, hill.mine, env);
  return { track, ground, hill, env, ...made, field: mineField(made.parts, made.mouths) };
}
/** Every half metre of every gallery: the frame there and the bore. */
const alongGalleries = m => m.parts.filter(p => p.kind === 'gallery').flatMap(p => {
  const out = [];
  for (let d = p.d0; d <= p.d1; d += 0.5) out.push({ f: segFrame(p.seg, d, 1, {}), bore: boreFor(p.seg) });
  return out;
});

test('no rock on any road: the whole bore is open along every gallery, junctions and caverns too', () => {
  const m = mineOf();
  for (const { f, bore } of alongGalleries(m)) {
    assert.ok(m.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
    assert.ok(m.field.roof(f.pos.x, f.pos.z) >= bore.crown - 0.05);
    for (const [across, high] of boreProfile(bore)) for (const s of [-1, 1]) {
      assert.ok(m.field.roof(f.pos.x + f.side.x * s * across * 0.98, f.pos.z + f.side.z * s * across * 0.98) >= high - 0.05);
    }
  }
});
test('a plain gallery is exactly the bore', () => {
  const m = mineOf(), on = (off) => { const p = at(m.track, 'lost', 0, off); return m.field.sd(p.x, p.z); }, mid = at(m.track, 'lost');
  assert.ok(Math.abs(on(0) + 2.25) < 0.02 && Math.abs(on(2.25)) < 0.05 && Math.abs(on(-2.25)) < 0.05 && on(2.6) > 0.3);
  assert.ok(Math.abs(m.field.roof(mid.x, mid.z) - 5.4) < 0.02);
});
test('at a junction the two roads are in one room, with a bay for the lever each side of the toe', () => {
  const m = mineOf();
  for (const id of ['j1', 'j2']) {
    const sw = m.track.switches.find(s => s.id === id), toe = segFrame(sw.legs.straight[0], 0, 1, {});
    for (const s of [-1, 1]) {
      const spot = toe.pos.clone().addScaledVector(toe.side, s * LEVER.out).addScaledVector(toe.tan, -LEVER.back);
      assert.ok(m.field.sd(spot.x, spot.z) <= -1.5, `${id}: the bay on side ${s}`);
      assert.ok(m.field.inside(spot.x, 1.5, spot.z, 0.3));
    }
    const a = segFrame(sw.legs.straight[0], 6, 1, {}).pos, b = segFrame(sw.legs.branch.at(-1), sw.legs.branch.at(-1).len, 1, {}).pos;
    assert.ok(m.field.sd((a.x + b.x) / 2, (a.z + b.z) / 2) < -1, `${id}: between the roads`);
  }
});
test('a cavern is as wide and as high as the scene says, and eases in from the bore', () => {
  const m = mineOf(), sd = (label, along, off) => { const p = at(m.track, label, along, off); return m.field.sd(p.x, p.z); }, roof = label => { const p = at(m.track, label); return m.field.roof(p.x, p.z); };
  assert.ok(sd('canary', 0, 6) < -0.9 && sd('canary', 0, -6) < -0.9 && Math.abs(roof('canary') - 9) < 0.05);
  assert.ok(sd('ore', 0, 8) < -0.9 && sd('ore', 0, -8) < -0.9 && Math.abs(roof('ore') - 11) < 0.05);
  assert.ok(sd('canary', -14, 3.1) < 0 && sd('canary', -14, 3.4) > 0);       // where it begins, it is the standard bore (3.2 m)
  assert.deepEqual(m.problems, []);
});
test('the roof is everywhere at least a metre under the hillside', () => {
  const m = mineOf();
  for (const p of m.parts) for (const [x, z] of p.line) if (m.field.roof(x, z) > 0) assert.ok(m.ground.at(x, z, {}).hill - m.field.roof(x, z) > 1);
});
test('one mouth, at the label, pointing out; and depth runs from nothing there to full 25 m in', () => {
  const m = mineOf(), mouth = at(m.track, 'mouth');
  assert.equal(m.mouths.length, 1);
  assert.ok(Math.hypot(m.mouths[0].x - mouth.x, m.mouths[0].z - mouth.z) < 3);
  assert.equal(m.env.covered(m.mouths[0].x + 5 * m.mouths[0].tx, m.mouths[0].z + 5 * m.mouths[0].tz), false);
  const depth = (label, along = 0) => { const p = at(m.track, label, along); return depthAt(m.field, m.mouths, p.x, p.z); };
  assert.equal(depth('start'), 0);
  assert.equal(depth('mouth', -4), 0);
  assert.equal(depth('ore'), 1);
  let last = 0;
  for (let a = 0; a <= 40; a += 1) { const d = depth('mouth', a); assert.ok(d >= last - 1e-9 && d - last < 0.09); last = d; }
  assert.equal(last, 1);
});
test('a camera is in the mine a metre into the rock, and not over the hill nor outside the mouth', () => {
  const m = mineOf(), ore = at(m.track, 'ore'), wall = at(m.track, 'lost', 0, 2.25 + 0.8), far = at(m.track, 'lost', 0, 2.25 + 3), out = at(m.track, 'mouth', -6);
  assert.equal(m.field.holds(ore.x, 3, ore.z), true);
  assert.equal(m.field.holds(ore.x, 40, ore.z), false);
  assert.equal(m.field.holds(wall.x, 2, wall.z), true);
  assert.equal(m.field.holds(far.x, 2, far.z), false);
  assert.equal(m.field.holds(out.x, 2, out.z), false);
});
test('a cavern that cannot be is left out and said, and the mine is still made', () => {
  const odd = caverns => mineOf(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Odd', caverns } }] });
  const none = odd([{ name: 'lost label', near: 'nowhere', alongM: 0, lengthM: 20, halfM: 6, crownM: 8 }]);
  assert.equal(none.problems.length, 1);
  assert.match(none.problems[0], /cavern "lost label"/);
  assert.equal(none.parts.some(p => p.kind === 'cavern'), false);
  assert.ok(none.parts.some(p => p.kind === 'gallery'));
  const open = odd([{ name: 'in the yard', near: 'exchange', alongM: 0, lengthM: 20, halfM: 6, crownM: 8 }]);
  assert.match(open.problems[0], /cavern "in the yard"/);
});
const EDGE = { runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*10 NSW36L:p S16*12 S16:far S16*4 BUF' }, { from: 'p.branch', gauge: 'narrow', pieces: 'S16*12 S16:side S16*4 BUF' }], stops: [] };
test('points that lie across the mouth are said, and still no rock stands on either road', () => {
  const m = mineOf(EDGE, { hills: [{ near: 'p', alongM: 38, radiusM: 60, heightM: 40, mine: { name: 'Edge', caverns: [] } }] });
  assert.ok(m.problems.some(p => /points "p" lie across the mouth/.test(p)));
  for (const { f, bore } of alongGalleries(m)) assert.ok(m.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
  for (const p of m.parts.filter(q => q.kind === 'gallery')) for (const d of [p.d0 + 0.01, p.d1 - 0.01]) { const q = segFrame(p.seg, d, 1, {}).pos; assert.equal(m.env.covered(q.x, q.z), true); }
});
const TWO = gauge => ({ runs: [{ ...gauge, pieces: 'BUF@b S16*8 SW144L:in S16*30 S16:a S16*10 BUF' }, { from: 'in.branch', ...gauge, pieces: 'RS144R S16*27 S16:b S16*10 BUF' }], stops: [] });
const OVER_A = { hills: [{ near: 'a', alongM: 0, radiusM: 90, heightM: 40, mine: { name: 'Two roads', caverns: [] } }] };
test('two standard roads side by side are in one room; two narrow ones have a sliver between them, which is said', () => {
  const std = mineOf(TWO({}), OVER_A), a = at(std.track, 'a'), b = at(std.track, 'b');
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 4.592) < 0.01);
  assert.ok(std.field.sd((a.x + b.x) / 2, (a.z + b.z) / 2) < -0.85);
  assert.deepEqual(thinRock(std.parts, std.field), []);
  const narrow = mineOf(TWO({ gauge: 'narrow' }), OVER_A), thin = thinRock(narrow.parts, narrow.field);
  assert.ok(thin.length >= 1 && thin.every(t => t.lengthM >= MINE.run));
  for (const { f, bore } of alongGalleries(narrow)) assert.ok(narrow.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
  assert.deepEqual(thinRock(mineOf().parts, mineOf().field), []);        // the nose at a junction is not a sliver
});
test('a long mine is asked about quickly', () => {
  const m = mineOf(), t0 = Date.now();
  for (let i = 0; i < 200000; i++) m.field.sd(m.field.box.x0 + (i % 400) * 0.7, m.field.box.z0 + Math.floor(i / 400) * 0.4);
  assert.ok(Date.now() - t0 < 4000);
});
```

(Probed on 2026-12-28 with a reference reading of this shape: on the test line the bays read -1.60, midway between the roads 6 m past each toe -1.50, the canary's cavern -1.00 at 6 m aside with its roof at 9.00, the ore's -1.00 at 8 m with 11.00, a plain gallery 0.00 at its wall and 0.35 at 2.6 m, the least hill over any roof 2.2 m. The `EDGE` hill puts the tunnel's start inside both legs of `p`; the two roads of `TWO` are 4.592 m apart and both in tunnel.)

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: FAIL, `src/mine.js` cannot be found.
- [ ] **Step 3: Implement** `src/mine.js` to the interface above. A gallery's ends are found as the samples say (`MINE.step` apart); a part of one sample is dropped.
- [ ] **Step 4: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Commit.** `git commit -m "The shape of a mine: galleries, caverns and lever bays as one hollow; mouths and depth (src/mine.js)"`

**If the spike found otherwise:** if Q2 kept swept sections and not one hollow shape, this task changes its approach: `mineParts` stays, `mineField` is still made (the cameras, the look and the map ask it), but a junction also yields a part of kind `'chamber'` (from the toe less `LEVER.back` to where the roads are `2 * half + 0.6` apart, as wide as both) and Task 4 sweeps it; every test above still holds. If Q3 found that a cavern needs more hill over it than 4 m, change the figure in the contract (Task 2, Step 4) and the test of the hillside. If Q7 found a bay of 1.6 m too small, change `MINE.bay` and the two figures in the junction test.

---

### Task 4: Drawing the mine

**Files:**
- Create: `src/mine-look.js`
- Modify: `src/tunnel.js` (`LOOKS`, line 17; the lining loop, lines 66 to 72; the portal: `haunch`, lines 87 to 97, and the slabs, lines 122 to 129), `src/main.js` (beside `buildTunnels`, lines 216 to 218; where the track's look is changed, lines 498 to 500; `?hide=`, line 786)
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `mineParts`, `mineField`, `thinRock`, `MINE` (Task 3); `ground.mineAt` (Task 2); `boreFor` from `src/tunnel.js`; `segFrame`, `TRACK_Y` from `src/world.js`.
- Produces, from `src/mine-look.js`: `buildMines(track, ground, style = 'real', { glow = null } = {})` → a `THREE.Group`. With no mine in the scene it is empty, and every function below answers `null`, 0 or `false`.
  - `group.userData.mines`: `[{ name, hill, parts, mouths, problems, field, lit: false }]`, one for each hill with `mine`. Each problem, and each place `thinRock` finds, is a `console.warn` beginning `mine "<name>":`.
  - `group.userData.at(p)` → the mine whose `field.holds` the world point `p` (`{ x, y, z }`; `y` less `TRACK_Y`), or `null`.
  - `group.userData.depth(p)` → `depthAt` for that mine, or 0.
  - Children, by `name`: `cave` (one mesh for each mine: floor, walls and roof, faces turned inwards, `THREE.FrontSide`, vertex colours) and `sets` (the timbering: an instanced mesh).
- Produces, in `src/tunnel.js`: a stretch whose middle is under a mine (`ground.mineAt`) gets no lining and no cinder floor, and its portal is built in `LOOKS[style].rock` (`real: 0x6b6358`, `brick: 0x8a8f94`) for brick and stone alike. Everything else is as it was.

How the cave is made, which the tests do not settle: marching squares on a grid of `MINE.grid` over `field.box`, on `sd`. Each square or part-square in the open gives a floor at 0.1 m over the datum and a roof at `field.roof`; each edge of the boundary a wall from the floor to the roof there. A wall is left out where the boundary is a mouth's plane, so the mouth is open. Rock is rough: a wall's vertices are moved outwards, never inwards, by up to `MINE.rough`, and a roof's upwards, by a hash of where they are (the same place always moves the same way). Colour: `real: 0x3b352f`, `brick: 0x5a5e62`, each vertex within a tenth of it lighter or darker; `roughness: 1`; `envMapIntensity: 0`. The timbering: every `MINE.sets` metres along each gallery, where the place is in no cavern and no bay, two posts 0.3 m square standing in the wall (their inner faces on the bore's wall, not inside it) and a cap across at the springing; a frame is left out where either post would not stand in rock (`sd` at the middle of the post is under 0: it would be in a junction's chamber, on the other road); and one such frame 1 m outside each mouth. Timber `0x5a4630`.

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { buildTunnels } from '../src/tunnel.js';
import { TRACK_Y } from '../src/world.js';
import { buildMines } from '../src/mine-look.js';

const built = (layout = LINE, terrain = LAND) => { const w = world(layout, terrain); return { ...w, mines: buildMines(w.track, w.ground), tunnels: buildTunnels(w.track, w.ground) }; };
/** Every vertex of some meshes, in the world. */
function vertices(meshes) {
  const out = [], p = new THREE.Vector3();
  for (const m of meshes) { m.updateMatrixWorld(true); const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) out.push(p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); }
  return out;
}
/** Every 0.25 m of every piece of track: where it is, and its bore. */
const everyTrack = track => track.segments.flatMap(seg => Array.from({ length: Math.ceil(seg.len * 4) + 1 }, (_, i) => ({ pos: segFrame(seg, Math.min(i / 4, seg.len), 1, {}).pos, half: boreFor(seg).half })));
const nearestTrack = (line, v) => { let best = Infinity, half = 0; for (const q of line) { const d = Math.hypot(v.x - q.pos.x, v.z - q.pos.z); if (d < best) { best = d; half = q.half; } } return { d: best, half }; };

test('a scene with no mine has nothing drawn for one, and its tunnel is lined as ever', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8')).scene;
  const w = world(pack.layout, pack.terrain), mines = buildMines(w.track, w.ground);
  assert.equal(mines.children.length, 0);
  assert.deepEqual(mines.userData.mines, []);
  assert.equal(mines.userData.at({ x: 0, y: TRACK_Y + 2, z: 0 }), null);
  assert.equal(mines.userData.depth({ x: 0, y: TRACK_Y + 2, z: 0 }), 0);
  assert.ok(buildTunnels(w.track, w.ground).children.some(o => o.material.color.getHex() === 0x2b2624));
});
test('the test mine is one cave of a size a tablet can draw, and the tunnel leaves its lining to it', () => {
  const { mines, tunnels } = built(), caves = mines.children.filter(o => o.name === 'cave');
  assert.equal(caves.length, 1);
  const tris = caves[0].geometry.index ? caves[0].geometry.index.count / 3 : caves[0].geometry.attributes.position.count / 3;
  assert.ok(tris > 4000 && tris < 40000, `${tris} triangles`);
  assert.equal(caves[0].material.side, THREE.FrontSide);
  assert.equal(tunnels.children.some(o => o.material.color.getHex() === 0x2b2624), false);
  assert.ok(tunnels.children.some(o => o.material.color.getHex() === 0x6b6358));          // the portal, in rock
});
test('no wall of the cave stands on a road or across the mouth, and no timber is inside the bore', () => {
  const { track, mines } = built(), line = everyTrack(track);
  for (const name of ['cave', 'sets']) {
    const meshes = mines.children.filter(o => o.name === name), points = name === 'sets'
      ? meshes.flatMap(m => { const out = [], mat = new THREE.Matrix4(), a = m.geometry.attributes.position, p = new THREE.Vector3(); for (let k = 0; k < m.count; k++) { m.getMatrixAt(k, mat); for (let i = 0; i < a.count; i++) out.push(p.fromBufferAttribute(a, i).applyMatrix4(mat).clone()); } return out; })
      : vertices(meshes);
    assert.ok(points.length > 100, name);
    for (const v of points) {
      const high = v.y - TRACK_Y;
      if (high < 0.5 || high > 3) continue;
      const { d, half } = nearestTrack(line, v);
      assert.ok(d >= half - 0.05, `${name}: ${d.toFixed(2)} m from a road`);
    }
  }
});
test('the cave is under the hillside everywhere', () => {
  const { ground, mines } = built();
  for (const v of vertices(mines.children.filter(o => o.name === 'cave'))) assert.ok(ground.at(v.x, v.z, {}).top - v.y > 0.5);
});
test('the game can ask which mine a place is in, and how deep', () => {
  const { track, mines } = built(), ore = at(track, 'ore'), start = at(track, 'start'), [mine] = mines.userData.mines;
  assert.equal(mines.userData.at({ x: ore.x, y: TRACK_Y + 3, z: ore.z }), mine);
  assert.equal(mines.userData.at({ x: ore.x, y: TRACK_Y + 60, z: ore.z }), null);
  assert.equal(mines.userData.at({ x: start.x, y: TRACK_Y + 3, z: start.z }), null);
  assert.equal(mines.userData.depth({ x: ore.x, y: TRACK_Y + 3, z: ore.z }), 1);
  assert.equal(mine.name, 'Test level');
  assert.equal(mine.lit, false);
});
test('points across the mouth: drawn without a wall on either road', () => {
  const { track, mines } = built(EDGE, { hills: [{ near: 'p', alongM: 38, radiusM: 60, heightM: 40, mine: { name: 'Edge', caverns: [] } }] }), line = everyTrack(track);
  for (const v of vertices(mines.children.filter(o => o.name === 'cave'))) {
    const high = v.y - TRACK_Y;
    if (high >= 0.5 && high <= 3) { const { d, half } = nearestTrack(line, v); assert.ok(d >= half - 0.05); }
  }
});
```

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: the six new tests FAIL, `src/mine-look.js` cannot be found.
- [ ] **Step 3: Implement** `src/mine-look.js` and the change to `src/tunnel.js`. In `src/main.js`: `let mines = buildMines(track, ground, trackStyle, { glow: sky.fireLook.map })` beside `buildTunnels`, added to the scene; made again where `tunnels` is when the track's look changes; in the `?hide=track` list; `mines: mines.userData` added to `window.game` as a getter.
- [ ] **Step 4: Run capped** `tests/mine.test.mjs` and `tests/gauge.test.mjs` (its tunnel tests must not change), then the whole suite. Expected: PASS.
- [ ] **Step 5: Look.** Stills, each `scene=scene-mine-test&time=12&step=0`: `stand=j1,-10&cam=cab` (the chamber, both roads open, a bay each side); `at=canary,0,0,2.5,0,0` (the first cavern, looking in); `at=ore,0,2.5,3,90,0` (the ore cavern across; until Task 8 a camera more than 3 m from the track is lifted over the hill); `at=lost,0,0,2.5,0,0` (a gallery with its timbering); `at=mouth,-25,0,3,0,0` (the mouth from outside: a rock wall, a timber frame, and the way in open); `at=j2,24,0,2.5,180,0` (from beyond the junction looking back: the nose of rock between the two roads, the chamber past it). And one with `track=brick`. The mine is lit as the day is: that is right at this task. Say of each what stands where, and whether any hole shows grass, sky or the underside of the hill.
- [ ] **Step 6: Notes.** `docs/agents/known-gaps.md`: under "Left for the mine", take out "Points under a hill have no chamber" for a mine (it still holds for a plain tunnel: say so) and add what the stills showed that is not right.
- [ ] **Step 7: Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "A mine is drawn: rock galleries, a chamber at each junction, caverns, timbering; the tunnel leaves a mine's lining alone"`

**If the spike found otherwise:** if Q2 kept swept sections, `cave` is made by `sweep` (`src/world.js`) of each part's section, a chamber's widening as it goes, and the tests of this task still hold but for the count of triangles (take the spike's). If Q2 measured more than 40,000 triangles for a mine of this size, make `MINE.grid` 1 and say so in the findings. If Q3 found the hill's skin or the land showing inside a cavern, give the cave a second, outer shell there and say how in `docs/agents/track.md`.

---

### Task 5: Black underground

**Files:**
- Modify: `src/daylight.js` (after `daylight`, line 66), `src/mine-look.js`, `src/main.js` (the frame's light, lines 836 to 840; the fog, line 104), `docs/agents/daylight.md`
- Test: `tests/daylight.test.mjs`, `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `group.userData.depth`, `group.userData.at` (Task 4).
- Produces, from `src/daylight.js`:
  - `HAZE = { near: 300, far: 1700 }` (what `src/main.js` gives `scene.fog` today) and `UNDER = { near: 6, far: 70, litNear: 12, litFar: 180, hemi: 0.32, hemiSky: 0xffc890, hemiGround: 0x4a3a2a }`.
  - `underground(look, depth, lit = false)`: for `depth <= 0`, `look` itself, the same object. Otherwise a new one: `sunPower`, `lightPower`, `env`, `sky` and `stars` go to 0 as `depth` goes to 1; `hemiPower` to 0, or to `UNDER.hemi` if `lit`, with `hemiSky` and `hemiGround` going to `UNDER`'s; `fog`, `skyTint`, `horizon` and `zenith` to black; `dark` to 1; and two more, `fogNear` and `fogFar`, from `HAZE`'s to `UNDER`'s (`litNear`, `litFar` if `lit`). Numbers are mixed as `a * (1 - t) + b * t`, which gives the end value exactly at full depth (`mix` in that file, `a + (b - a) * t`, need not, and the tests ask for exactly 0, 1 and `UNDER.hemi`); colours go through `mixHex`. Every other key is as it was.
- Produces, on `buildMines`' group: `userData.lit(p)` → is the mine that holds `p` lit (false in the open); children named `curtains` and `card`; `userData.update(dt, camera, day)`, called each frame with the day's look before `underground`: it sets the card's colour to `day.horizon` and its opacity to the camera's depth.
- In `src/main.js`, each frame: `const day = daylight(hour), depth = mines.userData.depth(camera.position), look = underground(day, depth, mines.userData.lit(camera.position))`; `scene.fog.near = look.fogNear ?? HAZE.near` and the same for `far`; `mines.userData.update(dt, camera, day)`. Nothing else changes: `sky.update(look, …)` sets `sky.dark`, and the beam, the lamps and the exposure follow it as they do after sunset.

What is drawn at a mouth, which the tests do not settle: `curtains`, five planes across the way in, each black, `opacity: 0.32`, `transparent`, `depthWrite: false`, `fog: false`, `THREE.FrontSide` and facing out, 3 m apart. The first stands 4 m inside the mouth, or, where a cavern with `lamp` begins within 20 m of the mouth, 2 m past that cavern's far end; so from outside the lit cavern is seen and the way beyond it is dark. And `card`, one plane 1 m outside each mouth, as big as the bore, facing in, `MeshBasicMaterial`, `fog: false`, `toneMapped: false`, `transparent`: from deep inside, the mouth is a patch of the hour's sky and not a black hole.

- [ ] **Step 1: Write the failing tests.** In `tests/daylight.test.mjs`:

```js
import { underground, HAZE, UNDER } from '../src/daylight.js';

test('in the open the light is the day\'s own, the very same', () => {
  for (const h of [0, 6, 12, 21.5]) { const d = daylight(h); assert.equal(underground(d, 0), d); assert.equal(underground(d, -1, true), d); }
});
test('deep in a dark mine there is no light of the day\'s at any hour, and the lamps are wanted', () => {
  for (const h of [0, 6, 12, 21.5]) {
    const u = underground(daylight(h), 1);
    assert.deepEqual([u.sunPower, u.lightPower, u.hemiPower, u.env, u.sky, u.stars, u.fog, u.horizon, u.zenith, u.dark], [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    assert.deepEqual([u.fogNear, u.fogFar], [UNDER.near, UNDER.far]);
    assert.deepEqual([u.sunDir, u.lightDir, u.hour], [daylight(h).sunDir, daylight(h).lightDir, daylight(h).hour]);
  }
});
test('lit, a mine has a low warm light of its own and is seen further', () => {
  const u = underground(daylight(12), 1, true);
  assert.deepEqual([u.hemiPower, u.hemiSky, u.hemiGround, u.fogNear, u.fogFar, u.dark, u.lightPower], [UNDER.hemi, UNDER.hemiSky, UNDER.hemiGround, UNDER.litNear, UNDER.litFar, 1, 0]);
});
test('nothing jumps on the way in, and it only gets darker', () => {
  for (const lit of [false, true]) for (const h of [0, 12]) {
    const day = daylight(h);
    let last = underground(day, 0.0001, lit);
    assert.ok(Math.abs(last.hemiPower - day.hemiPower) < 0.01 && Math.abs(last.fogFar - HAZE.far) < 1);
    for (let d = 0.01; d <= 1.0001; d += 0.01) {
      const u = underground(day, d, lit);
      assert.ok(u.dark >= last.dark - 1e-9 && u.lightPower <= last.lightPower + 1e-9);
      assert.ok(Math.abs(u.hemiPower - last.hemiPower) < 0.02 && Math.abs(u.fogFar - last.fogFar) < 20 && Math.abs(u.dark - last.dark) < 0.02);
      last = u;
    }
  }
});
```

In `tests/mine.test.mjs`:

```js
test('a mine is dark until it is lit; at each mouth stand five curtains facing out and one card facing in', () => {
  const { track, mines } = built(), ore = at(track, 'ore'), p = { x: ore.x, y: TRACK_Y + 3, z: ore.z };
  assert.equal(mines.userData.lit(p), false);
  assert.equal(mines.userData.lit({ x: 0, y: 500, z: 0 }), false);
  const curtains = mines.children.filter(o => o.name === 'curtains'), cards = mines.children.filter(o => o.name === 'card');
  assert.equal(curtains.length, 5);
  assert.equal(cards.length, 1);
  const [mine] = mines.userData.mines, mouth = mine.mouths[0], out = new THREE.Vector3(mouth.tx, 0, mouth.tz), n = new THREE.Vector3();
  for (const c of curtains) {
    assert.ok(c.getWorldDirection(n).dot(out) > 0.95 && c.material.side === THREE.FrontSide && c.material.fog === false);
    // past the first cavern, which is lit: between 2 m and 16 m beyond its far end, 12 m past the canary
    const from = at(track, 'canary', 12), far = Math.hypot(c.position.x - from.x, c.position.z - from.z);
    assert.ok(far > 1.5 && far < 16.5, `a curtain ${far.toFixed(1)} m past the cavern`);
  }
  assert.ok(cards[0].getWorldDirection(n).dot(out) < -0.95);
  mines.userData.update(0.1, { position: new THREE.Vector3(ore.x, TRACK_Y + 3, ore.z) }, { horizon: 0xc3d3e0 });
  assert.equal(cards[0].material.opacity, 1);
  assert.equal(cards[0].material.color.getHex(), 0xc3d3e0);
  mines.userData.update(0.1, { position: new THREE.Vector3(0, 500, 0) }, { horizon: 0xc3d3e0 });
  assert.equal(cards[0].material.opacity, 0);
});
```

- [ ] **Step 2: Run capped** `tests/daylight.test.mjs` and `tests/mine.test.mjs`. Expected: the new tests FAIL (`underground` is not exported; `userData.lit` is not a function).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run capped** both files, then the whole suite. Expected: PASS.
- [ ] **Step 5: Look, and measure.** Stills, each `scene=scene-mine-test&step=0`, and the mean of each:
  - `mine-black`: `time=12&cam=free&at=lost,0,0,2.5,0,0` with the train left at `start`: black; a mean under 0.01.
  - `mine-beam`: `time=12&stand=j1,-10&cam=cab`: the chamber in the arc lamp by day, the gallery beyond going into the dark; a mean over 0.03.
  - `mine-first`: `time=12&at=canary,-8,0,2.5,0,0`: the first cavern (not black: the camera is 13 m in, and Task 6 gives it its lamp).
  - `mine-mouth-day` and `mine-mouth-dusk`: `at=mouth,-30,0,3,0,0` at `time=12` and `time=21.5`: from outside, the way in dark beyond the cavern.
  - `mine-out`: `time=12&at=canary,8,0,2.5,180,0`: from inside looking out: the mouth a patch of sky colour, not black.
  - `mine-midnight`: `time=0&stand=j1,-10&cam=cab`: as `mine-beam`.
  - And one of the first world, `scene=scene-ashby-vale&cam=chase&time=12`, to see that the open is as it was (the baseline says so too).
- [ ] **Step 6: Notes.** `docs/agents/daylight.md`: a paragraph "Underground": what `underground` does, that it goes by where the camera is, that only a mine is dark, the curtains and the card, and that a camera outside sees a mine's inside lit as the day is but for them. `docs/agents/known-gaps.md`: that a train in a mine, watched from a camera outside it (Helicopter over the hill), throws no beam by day; that the look goes by straight distance from the mouth, so a gallery that comes back within 25 m of the mouth behind rock is lighter than it should be.
- [ ] **Step 7: Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "A mine is black by day: the light goes by where the camera is, and the head lamp's beam comes on with it"`

**If the spike found otherwise:** if Q4 found a step in the picture on the way in, change `MINE.deep` (Task 3) and the figure in its test of depth. If Q4(c) found the mouth dark enough from outside without curtains, leave `curtains` out and take out its part of the test; if it found them not enough, also darken the cave's vertex colours by half within 20 m of a mouth (Task 4) and say so here. If Q4(d) found the card wrong (a flat patch that reads as a wall), leave `card` out and take the look to full dark only at 40 m. If Q5 chose another distance, change `UNDER.far`. If Q4 found that replacing the look cannot give black at all, stop and report: the approach of this task and of Task 6 must be chosen again with the user.

---

### Task 6: Lamps, and lighting the mine

**Files:**
- Modify: `src/mine.js`, `src/mine-look.js`, `src/main.js` (the list of options at its top; after the mines are built), `docs/agents/urls.md`, `docs/agents/daylight.md`
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `mineField`, a part's `lamp` and `glow` (Task 3); `userData.update` (Task 5).
- Produces, from `src/mine.js`: `lampSpots(parts, field)` → `[{ x, y, z, always, glow }]`: one for each cavern, at the middle of its line, 0.6 m under its crown, `always` if the cavern has `lamp`, `glow` its colour or `null`; and along the galleries one every `MINE.lampEvery` metres from half that in, 0.35 m under the roof there, `always: false`, `glow: null`, none where the place is inside a cavern. The galleries are taken as one length, in the order `mineParts` gives them (a gallery is one piece of track, often 4.6 m: taken one by one, none would be long enough for a lamp).
- Produces, from `src/mine-look.js`:
  - `MINE_LAMPS = 4`.
  - Each mine has `lamps`: `lampSpots` in the world's heights, each with `on`: it is on if `always`, or it has a `glow`, or the mine is `lit`.
  - `userData.light(on)`: lights or darkens every mine; returns `on`.
  - Children: `fittings` (an instanced mesh, one cage lamp for each spot without a `glow`), `bulbs` (their glass: bright where `on`, dead where not), `ore` (veins on the walls of a cavern with `glow`, of that colour, `fog: false`), `halo` (a sprite at each lamp that is `always`, only if `glow` was given to `buildMines`), and, only when the scene has a mine, `MINE_LAMPS` point lights named `lamp-0` to `lamp-3`.
  - `userData.update(dt, camera, day)` also moves the lights to the nearest lamps that are `on` within 120 m of the camera (colour `0xffb060`, or the lamp's `glow`; intensity 60, or 20 for a glow; distance 38, decay 1.6), and puts out the rest.
  - None of these materials has a `name`: that is how `Sky.collect` (`src/sky.js`) leaves a lamp alone.
- Produces: `?lit=1` lights every mine from the start. `game.mines.light(true)` from a script.

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { lampSpots } from '../src/mine.js';
import { MINE_LAMPS } from '../src/mine-look.js';

test('a lamp in each cavern and one every 22 m of gallery, each hanging in the open', () => {
  const m = mineOf(), lamps = lampSpots(m.parts, m.field);
  const always = lamps.filter(l => l.always), glow = lamps.filter(l => l.glow), plain = lamps.filter(l => !l.always && !l.glow);
  assert.equal(always.length, 1);
  assert.deepEqual(glow.map(l => l.glow), ['#ffb060']);
  const canary = at(m.track, 'canary'), ore = at(m.track, 'ore');
  assert.ok(Math.hypot(always[0].x - canary.x, always[0].z - canary.z) < 4 && Math.abs(always[0].y - 8.4) < 0.01);
  assert.ok(Math.hypot(glow[0].x - ore.x, glow[0].z - ore.z) < 6 && Math.abs(glow[0].y - 10.4) < 0.01);
  assert.ok(plain.length >= 8 && plain.length <= 16, `${plain.length} gallery lamps`);        // 302 m of gallery: 14 places, less those in the two caverns
  for (const l of lamps) assert.ok(m.field.inside(l.x, l.y, l.z, 0.2));
  const caverns = m.parts.filter(p => p.kind === 'cavern').map(p => mineField([p]));
  for (const l of plain) assert.ok(caverns.every(c => c.sd(l.x, l.z) > 0));
});
test('dark, only the first cavern\'s lamp and the ore are alight; lit, every lamp, and four real lights at the nearest', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines, lights = mines.children.filter(o => o.isPointLight);
  assert.equal(lights.length, MINE_LAMPS);
  assert.equal(mine.lamps.filter(l => l.on).length, 2);
  const eye = label => ({ position: new THREE.Vector3(at(track, label).x, TRACK_Y + 3, at(track, label).z) }), day = { horizon: 0xc3d3e0 };
  mines.userData.update(0.1, eye('lost'), day);                  // from `lost` the two are 64 m and 92 m off
  assert.equal(lights.filter(l => l.intensity > 0).length, 2);
  assert.equal(mines.userData.light(true), true);
  assert.equal(mines.userData.lit(eye('lost').position), true);
  assert.ok(mine.lamps.every(l => l.on));
  mines.userData.update(0.1, eye('lost'), day);
  assert.equal(lights.filter(l => l.intensity > 0).length, 4);
  const far = [...mine.lamps].sort((a, b) => eye('lost').position.distanceTo(new THREE.Vector3(a.x, a.y, a.z)) - eye('lost').position.distanceTo(new THREE.Vector3(b.x, b.y, b.z)))[3];
  for (const l of lights) assert.ok(l.position.distanceTo(eye('lost').position) <= eye('lost').position.distanceTo(new THREE.Vector3(far.x, far.y, far.z)) + 0.01);
  mines.userData.light(false);
  mines.userData.update(0.1, eye('lost'), day);
  assert.equal(lights.filter(l => l.intensity > 0).length, 2);
  assert.equal(mine.lamps.filter(l => l.on).length, 2);
});
test('a scene with no mine gets no light for one', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8')).scene, w = world(pack.layout, pack.terrain);
  const mines = buildMines(w.track, w.ground);
  let n = 0; mines.traverse(o => { if (o.isLight) n++; });
  assert.equal(n, 0);
  assert.equal(mines.userData.light(true), true);
});
```

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: the three new tests FAIL, `lampSpots` is not exported.
- [ ] **Step 3: Implement.** In `src/main.js`: `if (params.get('lit')) mines.userData.light(true);` after the mines are built and after each time they are made again (a mine made again keeps whether it was lit).
- [ ] **Step 4: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Look, and measure.** Stills, each `scene=scene-mine-test&step=0`:
  - `lamp-first`: `time=12&at=canary,-8,0,2.5,0,0`: the first cavern in its own warm light, the junction seen beyond it, the gallery past that dark.
  - `lamp-mouth-day` and `lamp-mouth-dusk`: `at=mouth,-30,0,3,0,0` at `time=12` and `time=21.5`: a warm light in the mouth; and `lamp-afar-dusk`: `time=21.5&at=start,0,40,6,0,0`, from across the yard.
  - `lamp-ore-dark`: `time=12&stand=ore,-20&cam=cab`: the veins glowing amber ahead, beyond the beam.
  - `lamp-lit-gallery`, `lamp-lit-ore`, `lamp-lit-junction`: with `lit=1`, from `at=lost,0,0,2.5,0,0`, `at=ore,-10,2.5,3,60,0` and `stand=j2,-10&cam=cab`: every fitting alight, the rock seen all along.
  - The cost: a script for `tools/page-eval.sh 'scene=scene-mine-test&lit=1&stand=j2,-10&cam=cab'` that times 300 frames, and the same in `scene=scene-narrow-test`; say both figures.
- [ ] **Step 6: Notes.** `docs/agents/urls.md`: `?lit=1`. `docs/agents/daylight.md`: lamps in a mine, the four real lights and how they are chosen, the ore's glow. `docs/agents/known-gaps.md`: that a lit mine has four real lights however many lamps, so a lamp far from the camera lights nothing; that a lamp's light is not stopped by rock (it shines into the next gallery); the frame times measured.
- [ ] **Step 7: Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "Lamps in a mine: the first cavern's is always on, the ore glows, and ?lit=1 lights every gallery"`

**If the spike found otherwise:** if Q6 chose another strength for the low light, change `UNDER.hemi` (Task 5) and its test. If Q6 found four more lights too dear (more than a quarter added to the frame's time), make `MINE_LAMPS` 2 and change the two counts of 4 in the test; if it found them cheap, leave it at 4: the tablet has not been measured. If Q10 found the first cavern's light is not seen from 300 m by day, make the halo three times as big and say so in the findings for Plan 4, which sets the mouth's heading.

---

### Task 7: Levers

**Files:**
- Modify: `src/mine.js`, `src/levers.js` (line 29; `watchLevers`, lines 73 to 85), `src/main.js` (the call of `watchLevers`, line 557)
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `LEVER` (Task 3); `group.userData.at` (Task 4).
- Produces, from `src/mine.js`: `leverReach(cameraMine, leverMine)` → may a lever be thrown from where the camera is: `true` unless the lever is in a mine and the camera is not in the same one.
- Produces, in `src/levers.js`: a lever's place comes from `LEVER.out` and `LEVER.back` (the figures are the same, so no lever moves); `watchLevers(dom, camera, levers, onThrow, reach = () => true)` calls `onThrow(sw)` only if `reach(sw)`.
- In `src/main.js`: `reach` is `sw => leverReach(mines.userData.at(camera.position), mines.userData.at(sw.lever.hit.getWorldPosition(new THREE.Vector3())))`. The P key is not changed: it throws the points ahead of the driven train wherever the camera is.

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { leverReach } from '../src/mine.js';
import { buildLevers } from '../src/levers.js';

test('a lever in a mine is thrown from inside that mine only; one in the open from anywhere', () => {
  const a = { name: 'a' }, b = { name: 'b' };
  assert.deepEqual([leverReach(null, null), leverReach(a, null), leverReach(a, a), leverReach(null, a), leverReach(b, a)], [true, true, true, false, false]);
});
test('every lever of the test mine stands in the open of a bay, clear of the rock; the yard\'s stand where they did', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines, group = buildLevers(track), p = new THREE.Vector3();
  group.updateMatrixWorld(true);
  for (const id of ['j1', 'j2']) {
    const sw = track.switches.find(s => s.id === id);
    sw.lever.hit.getWorldPosition(p);
    assert.equal(mines.userData.at(p), mine, id);
    assert.ok(mine.field.inside(p.x, 1.1, p.z, 0.3), `${id}: ${mine.field.sd(p.x, p.z).toFixed(2)} m from the rock`);
  }
  for (const id of ['steam', 'mine']) {
    const sw = track.switches.find(s => s.id === id), toe = segFrame(sw.legs.straight[0], 0, 1, {});
    sw.lever.hit.getWorldPosition(p);
    assert.equal(mines.userData.at(p), null, id);
    assert.ok(Math.abs(Math.hypot(p.x - toe.pos.x, p.z - toe.pos.z) - Math.hypot(2.7, 1)) < 0.01, id);
  }
});
```

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: the two new tests FAIL, `leverReach` is not exported.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Check in the page.** A script for `PORT=8124 tools/page-eval.sh 'scene=scene-mine-test&stand=j1,-10&cam=cab' scratch/lever-check.js` that: finds `j1` in `game.track.switches`; projects its lever's place to the screen with `game.camera` and dispatches `pointerdown` and `pointerup` there on the canvas; returns `j1.state` before and after (expected: `straight`, then `branch`). Then the same with `cam=free&at=start,0,30,60,0,-30` (the camera over the yard, in the open): expected no change. Say both results.
- [ ] **Step 6: Look.** `PORT=8124 tools/shot.sh lever-j1 'scene=scene-mine-test&stand=j1,-12&cam=cab&time=12&step=0'`: the lever stands in its bay to one side of the toe, in the beam. And `lever-j1-lit` with `lit=1`.
- [ ] **Step 7: Notes.** `docs/agents/known-gaps.md`: under "Left for the mine", take out the entry on a lever inside a narrow tunnel's lining for a mine (it still holds for points in a plain narrow tunnel: say so); add that a lever in the dark has no light of its own and is seen only in a beam or once the mine is lit, and that the lever has been thrown by a script, not by hand.
- [ ] **Step 8: Baseline.**
- [ ] **Step 9: Commit.** `git commit -m "Point levers in a mine stand in bays and are thrown from inside it"`

**If the spike found otherwise:** if Q7 found the lever not seen in the beam at 12 m, give each lever in a mine a small lamp of its own in `src/mine-look.js` (an unlit bulb material at the lever's place, `fog: false`), not a change to `src/levers.js`, and say so in the findings.

---

### Task 8: Cameras

**Files:**
- Modify: `src/mine.js`, `src/cameras.js` (`_aboveGround`, lines 240 to 246; the end of `update`, lines 322 to 341), `src/main.js` (after `rig.ground = ground`, line 393)
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `group.userData.at`, a mine's `field` (Tasks 3 and 4); `MINE.ahead`, `MINE.eye` (Task 3).
- Produces, from `src/mine.js`:
  - `viewIn(mode)` → `'own'` for `cab`, `tail`, `free` and `walk`; `'bored'` for every other mode: in a mine such a view goes into the gallery ahead of the train and watches it come on.
  - `boredAt(train)` → `{ s, to }`: where along its route the camera stands and which end of the train it watches. Going forward or standing with the reverser forward: `s = train.s + MINE.ahead`, `to: 'front'`. Backing (`train.backing`, or `train.speed < -0.05`): `s = train.s - train.length - MINE.ahead`, `to: 'tail'`.
- Produces, in `src/cameras.js`: `rig.mines` (set by `src/main.js` to `mines.userData`).
  - `_aboveGround`: a camera that a mine `holds` (`rig.mines.at`) is left where it is; under a mine's hill and not held, it is put above the hill as now; elsewhere nothing changes.
  - `update`: when the engine is in a mine (`rig.mines.at(lead.position)`) and `viewIn(this.mode) === 'bored'`, the pose is `train.frameAt(boredAt(train).s)`, raised by `MINE.eye` or by a metre less than the roof there if that is lower, looking at the end `boredAt` names. The modes `front` and `wheels` in a plain tunnel are as they were (18 m ahead).

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { viewIn, boredAt } from '../src/mine.js';

test('in a mine every view but the cab, the rear lookout, the free camera and walking goes in ahead of the train', () => {
  assert.deepEqual(['chase', 'front', 'trackside', 'side', 'wheels', 'heli', 'circle', 'orbit'].map(viewIn), Array(8).fill('bored'));
  assert.deepEqual(['cab', 'tail', 'free', 'walk'].map(viewIn), Array(4).fill('own'));
});
test('the camera stands ahead of the way the train is going: beyond its tail when it backs', () => {
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: 2, backing: false }), { s: 100 + MINE.ahead, to: 'front' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: 0, backing: false }), { s: 100 + MINE.ahead, to: 'front' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: -2, backing: true }), { s: 100 - 8 - MINE.ahead, to: 'tail' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: -2, backing: false }), { s: 100 - 8 - MINE.ahead, to: 'tail' });
});
test('nine metres ahead of an engine anywhere in the test mine there is open gallery at eye height, or the end of the road', () => {
  const m = mineOf();
  for (const p of m.parts.filter(q => q.kind === 'gallery')) for (let d = p.d0; d <= p.d1; d += 1) {
    const f = segFrame(p.seg, d, 1, {}), roof = m.field.roof(f.pos.x, f.pos.z);
    assert.ok(m.field.inside(f.pos.x, Math.min(MINE.eye, roof - 1), f.pos.z, 0.3));
  }
});
```

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: the three new tests FAIL, `viewIn` is not exported.
- [ ] **Step 3: Implement.** `train.frameAt` already keeps to the route it has (`src/train.js:851`): a place past the end of the road is the end of the road.
- [ ] **Step 4: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Look.** Stills, each `scene=scene-mine-test&time=12&step=0`, and for each say whether the engine is in the picture, lit by its own lamp, with no rock between: `stand=j1,-10` with each of `cam=chase`, `front`, `side`, `wheels`, `heli`, `circle`, `orbit`, `trackside`, `cab`, `tail`; `stand=ore,0&cam=chase` (in the cavern); `stand=worked,-19&cam=chase` (the engine, 7.5 m long, on the three radius-36 curves, which end 18.4 m before the label); `stand=ore,24&cam=chase` (at the buffers: the camera at the end of the road). Then two of the yard, `stand=exchange,0&cam=chase` and `cam=heli`, to see that the open is as before. Then one with the free camera flown in: `cam=free&at=j2,0,0,2.5,0,0` (black, and the camera in the gallery, not over the hill: the printed state or the still says which).
- [ ] **Step 6: Notes.** `docs/agents/known-gaps.md`: in the entry that begins "A camera is let stand within 3 m of the track", take out "The chase and side views will sit in a mine's lining" and say that the entry's figures still hold for a plain tunnel; add that in a mine eight views show the same thing (the train coming on from 9 m ahead), that the player's pan does nothing to them there (as in a tunnel), that Trackside does not stand beside the line underground, and that none of it has been watched moving.
- [ ] **Step 7: Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "Cameras go into a mine ahead of the train, and the free camera keeps to its galleries"`

**If the spike found otherwise:** if Q8 chose another distance than 9 m, change `MINE.ahead` and nothing else. If Q8 found a view that works as it is in a cavern (Orbit, say), let `viewIn` take a second argument, whether the engine is in a cavern, give that view `'own'` there, and add the case to the first test. If Q8 found the bored pose useless on a radius-36 curve (rock between camera and engine even with the cave's faces turned inwards), put the camera on the chord 6 m ahead there and say so.

---

### Task 9: The map

**Files:**
- Modify: `src/mine.js`, `src/map.js` (the places, lines 38 to 44; the line, lines 79 to 86; what it returns, lines 143 to 148), `src/main.js` (the call of `buildMap`, line 594; `userData.light`'s caller)
- Test: `tests/mine.test.mjs`

**Interfaces:**
- Consumes: `group.userData.mines`, `depthAt` (Tasks 3 and 4).
- Produces, from `src/mine.js`: `mapHides(depth, lit)` → `true` when a place at that depth of a mine is not drawn: `depth >= 1 && !lit`.
- Produces, in `src/map.js`: `buildMap({ …, hides = () => false })`: `hides(seg)` is asked for each segment each time the still part is painted, and a segment it names is not drawn; what `buildMap` returns gains `repaint()`, which paints the still part again if the map is open and marks it stale if not. The list of places leaves out every tunnel point that `ground.mineAt` puts under a mine.
- In `src/main.js`: `hides: seg => { const p = segFrame(seg, seg.len / 2, 1, {}).pos, mine = mines.userData.at({ x: p.x, y: p.y + 2, z: p.z }); return !!mine && mapHides(mines.userData.depth({ x: p.x, y: p.y + 2, z: p.z }), mine.lit); }`; a place for each mine in `extra`, `{ name: mine.name, kind: 'mine', x, z }` at its first mouth; and `map.repaint()` after every `mines.userData.light(…)`. So `game.mines.light` is wrapped in `src/main.js` to do both.

- [ ] **Step 1: Write the failing tests** in `tests/mine.test.mjs`:

```js
import { mapHides } from '../src/mine.js';

test('the map draws the first of the way in, and no more of a mine until it is lit', () => {
  assert.deepEqual([mapHides(0, false), mapHides(0.5, false), mapHides(1, false), mapHides(1, true), mapHides(0, true)], [false, false, true, false, false]);
});
test('on the test line the map leaves out both junctions, both dead ends and the ore cavern, and draws the yard and the mouth', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines;
  const hidden = label => { const seg = track.labels[label].at.seg, p = segFrame(seg, seg.len / 2, 1, {}).pos, q = { x: p.x, y: p.y + 2, z: p.z }, m = mines.userData.at(q); return !!m && mapHides(mines.userData.depth(q), m.lit); };
  assert.deepEqual(['j1', 'j2', 'ore', 'lost', 'worked'].map(hidden), Array(5).fill(true));
  assert.deepEqual(['start', 'exchange', 'steamRoad', 'mouth'].map(hidden), Array(4).fill(false));
  mines.userData.light(true);
  assert.deepEqual(['j1', 'j2', 'ore', 'lost', 'worked'].map(hidden), Array(5).fill(false));
});
test('no tunnel of the test line is left for the map to list: all of it is the mine', () => {
  const { ground } = world();
  assert.ok(ground.tunnels.length > 0);
  assert.equal(ground.tunnels.filter(p => !ground.mineAt(p.x, p.z)).length, 0);
});
```

- [ ] **Step 2: Run capped** `tests/mine.test.mjs`. Expected: the three new tests FAIL, `mapHides` is not exported.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run capped** `tests/mine.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Look.** `PORT=8124 tools/shot.sh map-dark 'scene=scene-mine-test&menu=map'` and `map-lit` with `&lit=1`; open `scratch/shots/map-dark.page.png` and `map-lit.page.png`. Dark: the yard, the way to the mouth and some 25 m beyond, "Test level" named in the list and on the map, no "Tunnel". Lit: the whole maze, thin where it is narrow. Then by script (`tools/page-eval.sh 'scene=scene-mine-test&menu=map'`): `game.mines.light(true)`, wait a frame, and read one pixel of the map's canvas at the ore cavern before and after; say that it changed. And the first world's map, `scene=scene-ashby-vale&menu=map`: its tunnel is still listed.
- [ ] **Step 6: Notes.** `docs/agents/known-gaps.md`: that a train in an unlit mine is still drawn on the map, so its dot shows where a gallery goes while it is there.
- [ ] **Step 7: Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "The map names a mine and does not draw its galleries until it is lit"`

**If the spike found otherwise:** if Q11 found the map shows something else of the mine (the hill's patch drawn so that the maze can be read from it), hide that too and add the case to the second test.

---

### Task 10: The whole thing checked

**Files:**
- Modify: `docs/agents/track.md`, `docs/agents/known-gaps.md`, `docs/agents/checking.md`, `AGENTS.md`, `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md`

**Interfaces:**
- Consumes: everything above.
- Produces: the notes an agent building roadmap Plan 4 reads first.

- [ ] **Step 1: The whole suite, capped.** Expected: PASS. Say the count.
- [ ] **Step 2: The tools.** `node tools/check-layout.mjs generators/mine-test-line.mjs` (every end joined); `node tools/check-signals.mjs scene-mine-test` (the line has one signal, on the way to `steam`; probed, its post is 3.3 m from the nearest track); `node generators/scene-mine-test.mjs && git status --short packs/scene-mine-test` (nothing changed: the pack is made again byte for byte); `node tools/run-world.mjs scene-mine-test 300` (probed on the line: no clash, nothing off the rails; Halcyon on Auto goes straight on at `steam` and at `mine`, through the changer, and ends on the exchange siding at 0 km/h with the status `end of the line`. It never enters the mine: on Auto no train does).
- [ ] **Step 3: Driven, in the page.** A script for `PORT=8124 tools/page-eval.sh 'scene=scene-mine-test&points=mine:branch,j1:straight,j2:straight&drive=0.25' scratch/mine-drive.js` that runs the game on (`game.run`) in steps of 5 s, easing the regulator to keep under 2 m/s as the test in Task 2 does, until Brass Halcyon is at rest, and returns where it is, its gauge, `game.mines.depth(game.camera.position)` and `game.clashes`. Expected: at rest on the road to `ore`, on narrow gauge, a depth of 1, no clash. This is the real engine, with its length and its lamp, where the test in Task 2 used a plain six-metre one.
- [ ] **Step 4: Halcyon's room.** Two stills, `scene=scene-mine-test&stand=worked,-19&time=12&step=0&lit=1` with `at=worked,-34,0,2.6,0,0` and with `at=worked,-10,0,2.6,180,0` (the engine on the radius-36 curves, seen along the track from behind it and from ahead): say whether any of it is in the rock. The spike's Q9 has the figures.
- [ ] **Step 5: The baseline,** one last time, and the first world looked at: `PORT=8124 tools/shot.sh last-ashby 'scene=scene-ashby-vale&cam=chase&warp=30'`, and Thornfield in one of its tunnels, `scene=scene-thornfield&cam=front&warp=120` (as it was: brick, lit as the day is).
- [ ] **Step 6: `docs/agents/track.md`:** a section "Mines": what a scene says; what `src/mine.js` makes of it (the parts, the field, why a junction needs no rule); what `src/mine-look.js` draws; what `src/tunnel.js` still does for a mine (the portal, the hill's skin); the rules a layout must keep (from Task 2, Step 4); how light, levers, cameras and the map behave; what one section for all a mine's narrow track means (one train in it at a time; an engine standing outside the mouth, facing in with its reverser forward, asks for 150 m ahead and so holds the whole mine; one that backs out gives it up); the test scene and its labels.
- [ ] **Step 7: `docs/agents/known-gaps.md`:** "Left for the mine" read through once more: every entry either still true and saying so, or gone. Add what no task has yet: smoke still rises through a mine's roof; a mine has no sound of its own (no echo); the mine has been seen in stills only, driven by script, and never by hand; what the tablet makes of four more lights is not known.
- [ ] **Step 8: `docs/agents/checking.md` and `AGENTS.md`:** in `AGENTS.md`'s table, rows for `src/mine.js` and `src/mine-look.js`, the generators' row, and `mine` among the tests; then `wc -c AGENTS.md` (under 30,000). In `docs/agents/checking.md`: after changing `src/mine.js`, `src/mine-look.js`, `src/tunnel.js` or the test line, run capped `tests/mine.test.mjs` and `tests/gauge.test.mjs` and take the stills of Task 4, Step 5.
- [ ] **Step 9: The roadmap.** In `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md`, under Plan 1, write what landed and what did not, in three lines at most; and under "The spike, and what it decides", check each figure given to a later plan against what was built.
- [ ] **Step 10: Commit.** `git commit -m "Mines: the notes, the known gaps, and the roadmap brought up to what was built"`

---

## Self-review (done when this plan was written, 2026-12-28)

- **Coverage.** Roadmap requirement 47 (black until lit, whatever the hour, for the free camera too): Tasks 5 and 8. 49 (the arc lamp is all the light, by day): Task 5. 51 (ordinary point levers underground): Tasks 3 and 7. 103 (rock galleries, caverns, darkness, lamps, the glow at the mouth): Tasks 3 to 6. 107 (lamps and timbering drawn by the engine): Tasks 4 and 6. 113 (the spike first): Task 1. 131 (Halcyon's size): Task 1, Q9, and Task 10, Step 4. The map (roadmap, "What the code is like", row 12): Task 9.
- **True of the code.** Every line number and name above was read in the checkout on 2026-12-28 at commit 29ccdd7. The test line, the two fixtures (`EDGE`, `TWO`) and the body of the driving test were run as probes in Node (`scratch/mission-plan/`), and the numbers the tests of Task 3 pin were checked against a reference reading of the shape. Nothing else was run: no test, no browser.
- **Names.** `mineParts`, `mineField`, `depthAt`, `thinRock`, `lampSpots`, `leverReach`, `viewIn`, `boredAt`, `mapHides`, `LEVER`, `MINE`, `ARCH` from `src/mine.js`; `buildMines`, `MINE_LAMPS` from `src/mine-look.js`, with `userData.mines`, `at`, `depth`, `lit`, `light`, `update`; `underground`, `HAZE`, `UNDER` from `src/daylight.js`; `ground.mineAt`; `watchLevers`' fifth argument; `buildMap`'s `hides` and `repaint`. Each is spelt the same wherever it is used.
- **Review Focus.** 1: Task 3 (`EDGE`) and Task 4 (its last test). 2: Task 3 (`TWO`). 3: Task 5 (the first and last tests of `underground`), and the baseline. 4: Task 3 (the cavern that cannot be). 5: Task 6 (lit and dark again) and Task 9 (the map after lighting).
