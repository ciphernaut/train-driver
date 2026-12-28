# Mine loops Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The mine test line gets a wrong road that brings the train back before the first junction, facing in, and an ore road that turns it round, so that it drives out head first with its wagon behind.

**Architecture:** The loops are track alone: one new set of points (`j0`) and one more at the ore road (`j3`), in narrow pieces that exist, under the same hill made wider. The engine already routes, holds and draws a train round them. It needs three small changes in `src/train.js` (the points in a mine lie the way the train will go before it gets there; points thrown by hand are pushed over, not derailed on, on narrow-only track; `spanOf`, which the wagons plan adds, must know a piece of track that comes twice on a route) and one figure in `src/mine-look.js` (a timber post by a set of points).

**Tech Stack:** three.js 0.188, plain ES modules, no build step. Tests: Node's runner, one file at a time under a memory cap. The page: headless Chrome through `tools/shot.sh` and `tools/page-eval.sh`.

**Spec:** docs/superpowers/specs/2026-12-29-mine-loops-design.md

It is built after `docs/superpowers/plans/2026-12-28-radium-mission-2.md` (wagons), which touches `src/train.js` too. Thornfield's own mine is a later plan (the roadmap's Plan 4).

## Global Constraints

- **Run capped, always.** One file: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`. A script: the same with `node <script>`. The whole suite: `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`. Never bare `node --test` or `npm test`.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`; never give `assert.ok` a train, a track or a mesh as its message.
- The server for this checkout runs on port 8126, started by the controller: start and stop none; if it does not answer, stop and say so. `PORT=8126` goes before `tools/shot.sh`, `tools/page-eval.sh` and `tools/baseline.sh`, which share one browser: one call at a time.
- **Worlds without a mine are unchanged:** `tools/run-world.mjs` prints the same for the three worlds, and the baseline gives 27 PASS and no FAIL.
- **The player is told nothing.** No hint, marker or message, and no changelog line (no listed world has a mine). The desk shows the name of the points ahead, so points in a mine have names that say nothing (`j0`, not `loop`).
- A generated pack is made again by its generator, never edited by hand.
- A new limit or unchecked thing goes into `docs/agents/known-gaps.md` in the same commit. `AGENTS.md` stays under 30,000 bytes (29,037 at 5def141, 29,244 with the wagons plan's first edits in the working tree); this plan adds nothing to it.
- Find each place by the text quoted, not by line number. Commit at the end of each task; never push.

## Review Focus

1. **Points thrown by hand, met from behind.** Whoever throws `j3` to go in meets it again set against them, always. At HEAD that derails the train above 4 m/s, on curves good for 4.55, and no crane can come. Test in Task 2.
2. **A lamp that lies.** After one lap `j0` lies for the loop while the route goes straight out: at HEAD the lamp showed the wrong way for 180 of 720 steps looked at. Test in Task 2.
3. **A piece of track twice on one route.** Once a train has a loop ahead of it, a wagon standing in the gallery is both behind it and ahead of it. The wagons plan's `spanOf` gives one stretch from the first to the last. Test in Task 2.
4. **Stopping over the joining points and backing out, taking a loop outwards, being put down in a loop.** Tests in Task 1.
5. **A camera ahead of the train where two galleries meet at a fine angle.** In the open, with the train in sight, all the way round. Test in Task 1; stills in Task 3.

## What the probes found (2026-12-29, in Node, on a copy of 5def141)

1. **Coming back over the same track works as the engine is.** The route (`path`) is a list of entries, not a set of pieces, so a piece may be in it twice, once each way; `occupies`, `_hold` and the drawing go by distance along it. An engine and a wagon went round both ways at 2 m/s and came out engine first; the changer set both to standard again; the mine is one block throughout and was free after. It backs out the way it came, too, from anywhere in a loop. What is wrong is only what Review Focus 1 to 3 say. A train longer than a loop would run through its own tail and nothing would say so: the loops are 111 and 146 m from points to points, and the train driven was 17 m.
2. **Both loops close exactly**, with pieces there are. A round-again loop between two sets of points that stand toe to toe closes by symmetry: 14 curves, and equal straights on opposite sides. The turning loop needs two straights cut to measure (`SX6375`, `SX10081`, from `exact` in `generators/closing.mjs`). `tools/check-layout.mjs`: every end joined, nothing fouls, no gauge fault.
3. **The cave holds.** Closed, out of every bore, no thin rock, a bay at each toe, 31,710 triangles (the test allows 40,000), about 1 s to build in Node. One fault: a timber post 9 cm inside the other road's bore, 1.7 m from a toe, when the sets happened to fall there (seen with 3 straights between `j0` and `j1`; with the 5 below none does, so it has a test of its own).
4. **Points met trailing:** on auto they go over to the train as it runs on to them. Set by hand the other way, the train pushes them over and they are left on auto; under the player's hand above 4 m/s it derails as well.
5. **The hill had to grow:** radius 190 m (from 150), its middle moved. The mouth is where it was, 1.15 m short of the label's joint. The hill stands 23.7 m at the least over the ore cavern (its crown is 11 m) and 20.6 m 9 m to a side.
6. **Map, views, run-world:** `hides` leaves out every piece of narrow track. The views `bored` and `behind`, every 2 m round both loops and both ways round the turning loop, were 2.24 m or more from rock with nothing between them and the train. `run-world scene-mine-test 900`: no clash; Auto still goes to the exchange siding.

**Two things in the design are not so.** "Radius 36 m" is radius 36 *studs*, 10.3 m: a loop is some 21 m across, not 72, so the maze has far more room than the design feared. And the first loop's points are met by a train going *out*, too, toe first: the way out has a choice at `j0`, the straight way being out.

**For Thornfield's plan (4), found here:** a turning loop makes the track outside it worked both ways, with signals facing back all along it (`buildBlocks`; an oval of 127 pieces: all 127). Points off a running line into a mine must be named in the layout's `trail`, which stops it (none of 127).

```
                        lost
                    ,---------.            ore (cavern)
                    |         |          ,-----.
  mouth  canary     '-- j0 == j1 --'   ,'       \
  ──┤────(lamp)──railEnd──<────>── j2 ── j3      |
                                    \     '-----'
                                     worked (buffers)
```
(`j0`'s toe faces in, `j1`'s, `j2`'s and `j3`'s face out.)

---
### Task 1: The looped line, and what holds it

**How things are run here:** capped, always: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/mine.test.mjs`, and a script the same with `node <script>`. A bare failing test once took all the machine's memory. Tests import `assert` from `'./assert.mjs'`. No browser in this task. The player is told nothing: points' names say nothing. Never push.

**Files:**
- Modify: `generators/mine-test-line.mjs`, `src/mine-look.js` (`timbering`), `tests/mine.test.mjs`, `docs/agents/track.md`, `docs/agents/urls.md`, `docs/agents/known-gaps.md`
- Generated: `packs/scene-mine-test/` (by `generators/scene-mine-test.mjs`)

**Interfaces:**
- Consumes: `NSW36L|R`, `NR36L|R`, `SX<hundredths>` from `src/pieces.js`; in the tests `built`, `mineOf`, `clearOfRoads`, `stock`, `world`, `at`.
- Produces: points `j0`, `j1`, `j2`, `j3`; labels `lost` (now in the round-again loop), `worked` (the one dead end), `ore`; in `tests/mine.test.mjs`, `JUNCTIONS` and `driven(points, { at, back, wagons })` → `{ t, track, sw, passed, go(seconds, done, pace), stop(), outside() }`.

- [ ] **Step 1: The tests.** In `tests/mine.test.mjs`, after the imports: `const JUNCTIONS = ['j0', 'j1', 'j2', 'j3'];`. Then the figures that change with the line:

| Test (its name begins) | Change |
|---|---|
| the four that loop `for (const id of ['j1', 'j2'])` | `for (const id of JUNCTIONS)` |
| "the yard is in the open" | `'j1', 'j2'` in the list under the hill becomes `...JUNCTIONS` |
| "driven by hand with the points set" | removed: its road ended at buffers; the tests below take its place |
| "a cavern the hill does not cover" | `[40, 15]` → `[40, 20]`; both `odd(14)` → `odd(19)`; the comment's 17.97 m and 15.53 m → 23.67 m and 20.62 m |
| "a cavern that runs past the end" | the cavern is `{ name: 'end', near: 'worked', … }`, `lengthM` is `[40, 20.2]`, the comment's 42.7 m is 19.74 m, the problem reads `cavern "end": runs past the end of the track` |
| "a lamp in each cavern" | `plain.length` from 15 to 21 (18 when this was written) |
| "each lever in a mine has a bulb" | 4 bulbs, not 2; `hang` from `[0, 1, 2, 3]` |
| "on the test line the map leaves out" | the hidden list is `[...JUNCTIONS, 'ore', 'lost', 'worked']`, seven of them; its name says every junction, both loops, the dead end and the ore cavern |

And at the end of the file:

```js
// --- the loops ---------------------------------------------------------------
const sectionOf = track => new Set(track.segments.filter(narrowOnly).map(seg => seg.block));
/** Brass Halcyon's length and a wagon (both change gauge) under the hand on the test line, its points set. */
function driven(points, { at: where = ['start', 9], back = false, wagons = 1 } = {}) {
  const track = buildTrack(LINE), sw = Object.fromEntries(track.switches.map(x => [x.id, x]));
  buildBlocks(track, locate(track, 'start'));
  for (const [id, way] of Object.entries(points)) sw[id].mode = sw[id].state = way;
  const t = new Train(track, Array.from({ length: 1 + wagons }, () => stock([1.435, 0.861])), []), loc = locate(track, ...where);
  t.service = 'light'; t.auto = false;
  t.place(back ? { ...loc, dir: -loc.dir } : loc);
  t.update(0);
  const names = new Map(Object.entries(track.labels).map(([label, item]) => [item.at.seg, label])), seen = new Set(), passed = [];
  /** Up to so many seconds at `pace` m/s, or until `done()`; true if it was. Each piece the front comes on to is put down once a visit. */
  const go = (seconds, done = () => false, pace = 2) => {
    for (let i = 0; i < seconds * 20 && !t.derailed; i++) {
      t.throttle = Math.abs(t.speed) < pace ? (pace > 4 ? 0.8 : 0.4) : 0; t.brake = Math.abs(t.speed) > pace + 0.2 ? 0.3 : 0;
      t.update(0.05);
      const e = t.path[t._at(t.dir > 0 ? t.s : t.s - t.length)];
      if (!seen.has(e)) { seen.add(e); const { seg } = e; if (seg.sw) { if (sectionOf(track).has(seg.block)) passed.push(`${seg.sw.id}.${seg.leg}`); } else if (names.has(seg)) passed.push(names.get(seg)); }
      if (done()) return true;
    }
    return false;
  };
  const stop = () => { for (let i = 0; i < 400; i++) { t.throttle = 0; t.brake = 1; t.update(0.05); } t.brake = 0; };
  return { t, track, sw, passed, go, stop, outside: () => t.standsOn().every(seg => !narrowOnly(seg)) && passed.at(-1) === 'mouth' };
}
const facing = t => t.frameAt(t.s - 1, {}).tan.clone();
const IN = ['mouth', 'canary', 'railEnd', 'j0.straight', 'j1.straight', 'j2.straight'], OUT = ['j2.straight', 'j1.straight', 'j0.straight', 'railEnd', 'canary', 'mouth'];

test('of the mine\'s roads one ends at buffers; the round-again road comes back before the first junction, and the ore road to its own points', () => {
  const { track } = world(), sw = id => track.switches.find(x => x.id === id);
  // Along a leg to the next points: which leg of which they are met by, if at the heel, and how far that is.
  const along = (id, leg) => { let [seg] = sw(id).legs[leg], end = 0, long = 0; for (;;) { long += seg.len; const [on] = seg.ends[1 - end]; if (!on) return ['buffers', long]; if (on.seg.sw) return [on.end ? `${on.seg.sw.id}.${on.seg.leg}` : on.seg.sw.id, long]; seg = on.seg; end = on.end; } };
  assert.equal(along('j2', 'branch')[0], 'buffers');
  const [again, againM] = along('j1', 'branch'), [turn, turnM] = along('j3', 'straight');
  assert.deepEqual([again, turn], ['j0.branch', 'j3.branch']);
  assert.ok(Math.abs(againM - 111.4) < 0.2 && Math.abs(turnM - 145.9) < 0.2, `${againM.toFixed(1)}, ${turnM.toFixed(1)}`);    // each far longer than a train: one that met its own tail would run through it
  buildBlocks(track, locate(track, 'start'));
  assert.equal(sectionOf(track).size, 1);
});
test('driven round the turning loop, either way, a train comes out of the mouth engine first, its wagon behind, and leaves the mine free', () => {
  for (const way of ['straight', 'branch']) {
    const { t, track, sw, passed, go, outside } = driven({ mine: 'branch', j3: way }), [engine, wagon] = t.vehicles, ore = track.labels.ore.at.seg.block;
    assert.ok(go(150, () => passed.at(-1) === 'mouth'), passed.join());
    const inward = facing(t);
    assert.ok(go(400, () => passed.length > 7 && outside()), passed.join());
    const other = way === 'straight' ? 'branch' : 'straight';
    assert.deepEqual(passed, [...['start', 'stdEnd', 'ch'].filter(l => passed.includes(l)), ...IN, `j3.${way}`, 'ore', `j3.${other}`, ...OUT]);
    assert.ok(facing(t).dot(inward) < -0.9 && t.dir === 1 && t.speed > 0);
    assert.ok(t.vehicles[0] === engine && t.vehicles[1] === wagon);
    const out = segFrame(track.labels.mouth.at.seg, 0, -1, {}).tan;
    assert.ok(engine.position.clone().sub(wagon.position).dot(out) > 5);
    assert.ok(ore.owner === t || ore.owner === null);
    assert.equal(sw.j3.mode, 'auto');                                      // thrown by hand going in, run through coming back: left to the trains again
    go(120, () => t.vehicles.every(v => v.userData.gauge === 'standard'));
    assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['standard', 'standard']);
    assert.equal(ore.owner, null);
  }
});
test('the round-again road brings a train back to the first junction facing in, as often as it is taken, and a thrown lever lets it on', () => {
  const { t, sw, passed, go, outside } = driven({ mine: 'branch', j1: 'branch' }), first = { n: 0, at: null };
  const laps = n => () => passed.filter(p => p === 'j1.branch').length === n;
  assert.ok(go(200, laps(1)));
  first.at = facing(t);
  assert.ok(go(200, laps(3)), passed.join());
  assert.ok(facing(t).dot(first.at) > 0.999);
  assert.deepEqual(passed.slice(-6), ['lost', 'j0.branch', 'j1.branch', 'lost', 'j0.branch', 'j1.branch']);
  go(20); sw.j1.mode = sw.j1.state = 'straight'; t.reroute();
  assert.ok(go(600, outside), passed.join());
  assert.deepEqual(passed.slice(-10), ['j2.straight', 'j3.straight', 'ore', 'j3.branch', ...OUT]);
});
test('taken outwards, with the lever thrown at the points where it joins, the round-again road brings a train back to them facing out', () => {
  const { t, sw, passed, go, outside } = driven({ mine: 'branch' });
  assert.ok(go(400, () => passed.at(-1) === 'j3.branch'));
  const p = t.nextPoints();
  assert.equal(p.sw, sw.j0);                                               // the next met at the toe: what P throws, from anywhere round the loop
  sw.j0.mode = sw.j0.state = 'branch'; t.reroute();
  assert.ok(go(400, () => passed.filter(x => x === 'j0.branch').length === 2), passed.join());
  assert.deepEqual(passed.slice(-4), ['j0.branch', 'lost', 'j1.branch', 'j0.branch']);
  go(15); sw.j0.mode = sw.j0.state = 'straight'; t.reroute();
  assert.ok(go(400, outside), passed.join());
});
test('from inside either loop a train backs out the way it came, and one put down in a loop drives out', () => {
  for (const [points, until] of [[{ mine: 'branch', j1: 'branch' }, 'lost'], [{ mine: 'branch' }, 'ore'], [{ mine: 'branch' }, 'j3.branch']]) {
    const { t, passed, go, stop } = driven(points);
    assert.ok(go(400, () => passed.at(-1) === until)); go(12); stop();       // at j3.branch: standing over the points it came in by
    t.dir = -1;
    assert.ok(go(500, () => t.standsOn().every(seg => !carries(seg, 'narrow'))) && !t.derailed, `${until}: ${passed.join()}`);
  }
  for (const back of [false, true]) for (const label of ['ore', 'lost']) {
    const { t, passed, go, outside } = driven({}, { at: [label, 2], back });
    assert.ok(go(500, outside), `${label}, ${back}: ${passed.join()}`);
  }
});
test('on Auto, sent in by the lever at the mine\'s points, a train goes round by the ore and out again', () => {
  const { t, track } = driven({ mine: 'branch' }), been = new Set();
  t.auto = true; t.reroute();
  for (let i = 0; i < 20 * 600; i++) { t.update(0.05); for (const seg of t.standsOn()) been.add(seg); }
  assert.ok(been.has(track.labels.ore.at.seg) && !been.has(track.labels.lost.at.seg));
  assert.ok(!t.derailed && t.standsOn().every(seg => !carries(seg, 'narrow')), t.status);
});
test('round both loops the views stand in the open gallery and see the end of the train they watch', () => {
  const track = buildTrack(LINE), ground = makeGround(track, [], LAND), mines = buildMines(track, ground), [mine] = mines.userData.mines, ray = new THREE.Raycaster();
  const rock = mines.children.filter(o => ['cave', 'sets'].includes(o.name));
  mines.updateMatrixWorld(true);
  for (const points of [{ mine: 'branch', j3: 'straight' }, { mine: 'branch', j3: 'branch' }, { mine: 'branch', j1: 'branch' }]) {
    const { t, passed, go } = driven(points);
    let last = 0, looked = 0;
    go(400, () => {
      if (t.s - last < 2 || !passed.some(p => p.startsWith('j0'))) return false;
      last = t.s;
      for (const view of ['bored', 'behind']) {
        const { s, to } = boredAt(t, view), eye = t.frameAt(s, {}).pos.clone(), end = t.frameAt(to === 'front' ? t.s - 1 : t.s - t.length + 1, {}).pos.clone(), say = `${view} at ${passed.at(-1)}, ${t.s.toFixed(0)} m`;
        eye.y += MINE.eye; end.y += 2.2;
        assert.ok(mine.field.inside(eye.x, eye.y - TRACK_Y, eye.z, 0.3), `${say}: in the rock`);
        const way = end.sub(eye); ray.far = way.length(); ray.set(eye, way.normalize());
        assert.equal(ray.intersectObjects(rock, false).length, 0, `${say}: rock between`);
        looked++;
      }
      return passed.filter(p => p === 'j0.branch').length === 1 || (passed.includes('ore') && passed.at(-1) === 'j0.straight');
    });
    assert.ok(looked > 80, `${looked}`);
  }
});
test('wherever the timber sets fall by a set of points, no post of one stands in the bore of the other road', () => {
  const line = studs => ({ runs: [{ gauge: 'narrow', pieces: `BUF@b S16 NSW36R:a SX${studs * 100} S16*3 NSW36L@branch:p S16*6 BUF` }, { from: 'a.branch', gauge: 'narrow', pieces: 'S16*3 BUF' }, { from: 'p.straight', gauge: 'narrow', pieces: 'S16*6 BUF' }], stops: [] });
  const land = { hills: [{ near: 'p', alongM: 0, radiusM: 120, heightM: 40, mine: { name: 'Slid', caverns: [] } }] };
  for (let studs = 4; studs <= 25; studs++) clearOfRoads(built(line(studs), land), 'sets', [0.5, 1.5, 3]);       // sets stand 6 m apart, 20.9 studs
});
```

- [ ] **Step 2: Run it capped; it fails** (`nothing in the layout is called "j0"` and the like).

- [ ] **Step 3: The line.** In `generators/mine-test-line.mjs` the runs from `railEnd.b` and `j1.branch`, and the hill:

```js
    { from: 'railEnd.b', gauge: 'narrow', pieces: 'S16*2 NSW36R@straight:j0 S16*5 NSW36L:j1 S16*3 NR36R*2 S16*5 NSW36R:j2 S16*3 NSW36L:j3 NR36R*2 S16*4 S16:ore S16*3 NR36L*8 SX6375 NR36L*2 SX10081 NR36L' },
    { from: 'j1.branch', gauge: 'narrow', pieces: 'NR36L*3 S16 S16:lost S16 NR36L*4 S16*5 NR36L*4 S16*3 NR36L*3' },
```
```js
  hills: [{ near: 'j2', alongM: -18, offsetM: 8, radiusM: 190, heightM: 44, mine: { … as it is … } }],
```

  The run from `j2.branch`, the caverns and everything outside the mine stay. Five straights between `j0` and `j1`, not fewer: with three, the one light over the levers goes to `j0`'s behind the train and not to `j1`'s ahead of it. The file's header comment and the `input` sentence in `generators/scene-mine-test.mjs` say what is there now: four sets of points, a road that comes round again, a turning loop at the ore cavern, one dead end. The header adds why each loop closes: the first by symmetry, the second by two straights cut to measure (`exact` in `generators/closing.mjs`, on headings 135 and 180 from `j3`).

- [ ] **Step 4: Check the line and make the pack** (both capped): `node tools/check-layout.mjs generators/mine-test-line.mjs` (`every end is joined and no track fouls another`; 835 m, 6 points), `node generators/scene-mine-test.mjs`, `node tools/check-signals.mjs scene-mine-test` (2 signals, the nearest upright 3.3 m from a track: the second is new, short of the `mine` points for a train coming out head first).

- [ ] **Step 5: Run the tests.** One fails: `wherever the timber sets fall…` (`sets at 0.5 m: 2.17 m from the middle of a road`).

- [ ] **Step 6: The timber post.** `posts` in `timbering` (`src/mine-look.js`) asks after the middle and the outer face of a post, and the inner face is the one nearest the other road. `[0.5, 1].map(k =>` becomes `[0.05, 0.5, 1].map(k =>`, and the comment above it says inner face, middle and outer face.

- [ ] **Step 7: Run the tests again:** all pass. Then `tests/gauge.test.mjs`, capped: all pass.

- [ ] **Step 8: Notes.** `docs/agents/track.md`, "Mines": the paragraph "The test line" says the new roads (from `railEnd`: `j0`, whose branch is the round-again road's way back in; `j1`, whose branch goes round by `lost` to `j0`; `j2`, whose branch ends at `worked`; `j3`, both of whose legs are the turning loop with `ore` in it; 111 and 146 m from points to points), two signals, not one, and drops "and its buffers". In "One section", "On Auto no train goes in" is now: with the points on auto none does; with `mine` thrown to the branch by hand one goes round by the ore and out again, since that road no longer ends at buffers. `docs/agents/urls.md`: `j0` and `j3` in the label list. `docs/agents/known-gaps.md`, "Left for the mine": the entry on `?points=mine:branch&drive=0.25` says that it held while the road ended at buffers, and is to be looked at again (Task 3 does); and new entries: a train longer than a loop would run through its own tail, and nothing says so (the test line's are 111 and 146 m); on the test line, where every way out ends at buffers in the end, `j0`'s straight way counts as a dead end (`dead` in `src/layout.js`), so with `j0` set straight *by hand* a train on Auto goes round the first loop for ever (a probe in Node; on auto it goes out).

- [ ] **Step 9: Commit:** `The mine test line gets a road that comes round again and a turning loop at the ore cavern`.

---
### Task 2: Points in a mine, and a route that meets itself

**How things are run here:** capped, always: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`, a script the same with `node <script>`, the whole suite with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`. Tests import `assert` from `'./assert.mjs'`; never give `assert.ok` a train as its message. The server on 8126 is the controller's: start and stop none. A world without a mine must run exactly as before. Never push.

**Files:**
- Modify: `src/train.js`, `tests/mine.test.mjs`, `docs/agents/track.md`; and the callers of `spanOf` (`src/wagons.js`, `src/train.js`)

**Interfaces:**
- Consumes, from Task 1 in `tests/mine.test.mjs`: `JUNCTIONS`; `driven(points, { at: [label, m], back, wagons })` → `{ t, track, sw, passed, go(seconds, done, pace), stop(), outside() }`, a train under the hand on the mine test line, `passed` the labels and `<points>.<leg>` its front has come on to; `stock(gaugesM)`, a vehicle 6 m long. From `src/gauge.js`: `narrowOnly(seg)`, `blockFor(seg)`. From the wagons plan: `Train.spanOf(other)` → `{ from, to, same }` or `null`.
- Produces: `Train._setPoints()`; `Train.spanOf(other, way = 0)`: `way` 1 the next stretch ahead (some of it beyond the front), -1 the next behind (some of it behind the tail), 0 the nearest either way.

- [ ] **Step 1: Record what the worlds do:** `for w in default scene-steelworks scene-thornfield; do <capped> node tools/run-world.mjs $w 1200 > scratch/loops-before-$w.json; done`.

- [ ] **Step 2: The tests,** at the end of `tests/mine.test.mjs`:

```js
test('in the mine the points a train comes up to lie the way it will go, so their lamp says so', () => {
  const { t, sw, passed, go, outside } = driven({ mine: 'branch', j1: 'branch' });
  let looked = 0, wrong = 0;
  const look = () => { const p = t.nextPoints(); if (p && p.distance > 1 && p.distance < 50 && JUNCTIONS.includes(p.sw.id)) { looked++; if (p.sw.state !== p.leg) wrong++; } };
  go(300, () => { look(); return passed.at(-1) === 'lost'; });
  sw.j1.mode = sw.j1.state = 'straight'; t.reroute();
  assert.ok(go(700, () => { look(); return outside(); }));
  assert.ok(looked > 1000, `${looked}`);
  assert.equal(wrong, 0);
});
test('points thrown by hand and met from behind at the line\'s speed: in the mine the train pushes them over, on standard track it is off', () => {
  const pace = 4.4;                                                          // the narrow curves are good for 4.55 m/s
  const { t, sw, passed, go, stop } = driven({ mine: 'branch', j3: 'straight' });
  go(400, () => passed.at(-1) === 'j3.straight');
  assert.ok(go(200, () => passed.at(-1) === 'j3.branch', pace));
  assert.ok(!t.derailed && t.speed > 4.2 && sw.j3.mode === 'auto' && sw.j3.state === 'branch');
  const std = driven({ mine: 'branch' }, { at: ['exchange', 14], back: true, wagons: 0 });
  std.go(60, () => std.t.standsOn().some(seg => seg.sw), pace);
  assert.ok(std.t.derailed);
});
test('a train that meets a piece of track twice on its route is told of a wagon on it once at a time: the nearest, or the next that way', () => {
  const near = (got, want, say) => assert.ok(Math.abs(got - want) < 0.05, `${say}: ${got}, not ${want}`);
  const wagon = (track, label) => { const c = new Train(track, [stock([1.435, 0.861])], []); Object.assign(c, { auto: false, unsignalled: true }); c.place(locate(track, label, 8)); c.update(0); return c; };
  const lap = driven({ mine: 'branch', j1: 'branch' }, { wagons: 0 });          // going round and round: `lost` comes again and again
  assert.ok(lap.go(400, () => lap.passed.at(-1) === 'j0.straight'));
  const a = lap.t.spanOf(wagon(lap.track, 'lost'), 1);
  near(a.to - a.from, 6, 'its length');
  assert.ok(a.from > lap.t.s && a.from - lap.t.s < 60 && a.same);
  const turned = driven({ mine: 'branch' }, { wagons: 0 });                     // in the turning loop: `railEnd` is behind it, and ahead of it on the way out
  assert.ok(turned.go(400, () => turned.passed.at(-1) === 'ore'));
  const cut = wagon(turned.track, 'railEnd'), { t } = turned, back = t.spanOf(cut, -1), on = t.spanOf(cut, 1);
  for (const p of [back, on]) near(p.to - p.from, 6, 'its length');
  assert.ok(back.to < t.s - t.length && on.from > t.s && back.same && !on.same);
  const nearest = t.spanOf(cut), gap = t.s - t.length - back.to < on.from - t.s ? back : on;
  assert.deepEqual(nearest, gap);
});
```

- [ ] **Step 3: Run it capped; these three fail:** the lamp (`wrong` is not 0), the points (`t.derailed` at `j3.branch`), and `spanOf` (a length of far more than 6 m; if the wagons plan has not landed, `spanOf is not a function`: then stop and say so).

- [ ] **Step 4: Points thrown by hand.** In `update`, `if (!this.auto && Math.abs(this.speed) > 4 && this.accidents) { this.derail(` gets `&& !narrowOnly(seg)` before the closing bracket, and the comment above it says why: a mine's points are light, thrown by hand with nothing locking them, and a turning loop brings a train back to the points it went in by. (`narrowOnly` joins the import from `./gauge.js`.)

- [ ] **Step 5: The lamp.** On signalled line the points ahead are set as the block is given (`_signals`). In a mine the whole of it is one block, so none were set until the train stood on them. A new method, called in `update` straight after `this._back = this._behind();`, with `const SET_AHEAD = 60;` (m: further than a lamp is seen in a gallery) beside `const BEHIND`:

```js
  _setPoints() {
    if (this.unsignalled || this.derailed) return;
    const way = this.backing ? -1 : 1, tail = this._at(this.s - this.length), front = this._at(this.s), seen = new Set();
    for (let i = tail; i <= front; i++) if (this.path[i].seg.sw) seen.add(this.path[i].seg.sw);
    for (let i = way > 0 ? front + 1 : tail - 1, e; (e = this.path[i]); i += way) {
      if ((way > 0 ? e.s0 - this.s : this.s - this.length - e.s0 - e.seg.len) > SET_AHEAD) break;
      const { sw } = e.seg, b = blockFor(e.seg);
      if (!sw || seen.has(sw)) continue;
      seen.add(sw);
      if (sw.mode === 'auto' && b?.kind === 'plain' && b.owner === this) sw.state = e.seg.leg;
    }
  }
```

  Its comment says: only points inside a plain block (narrow-only track is the only kind with any), only those left on auto, never those under the train, and of points that come twice on the route the first time only.

- [ ] **Step 6: `spanOf(other, way = 0)`.** As the wagons plan wrote it, it takes the first `from` and the last `to` over the whole route: with a wagon at `lost` and the train going round and round, a stretch from 273 to 1,663 m for a wagon 6 m long. It must keep each unbroken stretch apart (a new one where the pieces before was not under `other`, where `same` changes, or where the next `from` is 0.01 m or more past the last `to`), then give the nearest of those `way` allows, by the distance from the train's front or tail; `null` if there is none. Then its callers: one that looks ahead passes 1 (`_wagonsAhead`), one that looks behind passes -1, and `beyond(P, way, reach)` in `src/wagons.js` passes its `way`; the others keep 0. Read each call (`grep -n 'spanOf(' src/*.js`) and say in the report which got what. (A version of this passed the test in the probe.)

- [ ] **Step 7: Run capped, all passing:** `tests/mine.test.mjs`, `gauge`, `signals`, `train-parts`, `through`, `routes`, `couple`, `wagons`; then the whole suite.

- [ ] **Step 8: The worlds are as they were:** the loop of Step 1 again into `scratch/loops-after-$w.json`; `cmp` finds each the same.

- [ ] **Step 9: Notes.** `docs/agents/track.md`, "Mines", a paragraph "Points in a mine": they are set from 60 m off, the way the train will go, if left on auto; thrown by hand they stay so; met from behind they are pushed over at any speed and left on auto, where on standard track that is a derailment above 4 m/s. In "Wagons on plain track": `spanOf`'s `way`.

- [ ] **Step 10: The baseline** (it covers Task 1's change to `src/` too): `PORT=8126 timeout 3400 tools/baseline.sh check > scratch/baseline-check.log 2>&1`, about 25 minutes, nothing else on the browser and nothing in `src/` edited meanwhile. `grep -cE '^PASS' scratch/baseline-check.log` gives 27, `grep -E '^FAIL' scratch/baseline-check.log` nothing. Never re-record it.

- [ ] **Step 11: Commit:** `In a mine the points lie the way the train will go, and a train that comes round to points thrown by hand pushes them over`.

---
### Task 3: Driven and looked at in the page, and the notes for the next mine

**How things are run here:** `PORT=8126 tools/shot.sh <name> '<query>'` saves `scratch/shots/<name>.png` (and `<name>.page.png`, the whole page); `PORT=8126 tools/page-eval.sh '<query>' <script.js>` runs a script in the loaded game and prints what it returns. The server on 8126 is the controller's: start and stop none; if it does not answer, stop and say so. One call at a time. Node only capped (`systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node …`). Open each still with the Read tool and say what is in it; stills are not motion: say what was not watched moving. The player is told nothing. Never push.

**Files:**
- Create: `tools/mine-checks/loops.js`
- Modify: `docs/agents/checking.md`, `docs/agents/known-gaps.md`, `docs/agents/track.md`, `generators/INSTRUCTIONS.md`, `docs/superpowers/plans/2026-12-28-radium-mission-roadmap.md`

**Interfaces:**
- Consumes: the scene `scene-mine-test` with points `mine`, `j0` to `j3` and labels `mouth`, `ore`, `lost`; `window.game`: `train`, `track`, `run(seconds)`, `rig`, `camera`, `mines.at(position)`, `mines.hides(seg)`, `mines.light(on)`, `clashes`.
- Produces: `tools/mine-checks/loops.js`, which returns `{ ok, failed, passed, looked }`.

- [ ] **Step 1: The script** (run in Node against a stand-in for the page, where it gave `ok: true`; not yet in a page):

```js
// Brass Halcyon driven in the test mine: once round by the wrong road, then by the ore and out again.
//   PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'scene=scene-mine-test' tools/mine-checks/loops.js
const { game } = window, t = game.train, failed = [], passed = [], seen = new Set();
const frames = async n => { for (let i = 0; i < n; i++) await new Promise(requestAnimationFrame); };
const sw = id => game.track.switches.find(s => s.id === id), names = new Map(Object.entries(game.track.labels).map(([l, item]) => [item.at.seg, l]));
const set = (id, way) => { sw(id).mode = sw(id).state = way; t.reroute(); };
const check = (ok, what) => { if (!ok) failed.push(what); };
let looked = 0, last = 0;
async function go(max, done) {
  for (let left = max; left > 0 && !t.derailed; left -= 0.25) {
    t.throttle = t.speed < 3 ? 0.3 : 0; t.brake = t.speed > 3.4 ? 0.3 : 0;
    game.run(0.25);
    const e = t.path[t._at(t.s)], name = e.seg.sw ? `${e.seg.sw.id}.${e.seg.leg}` : names.get(e.seg);
    if (!seen.has(e)) { seen.add(e); if (name) passed.push(name); }
    if (t.s - last > 4) {
      last = t.s; await frames(2);
      // Well in, the camera of a view that goes into the gallery is in the mine with the train.
      if (game.mines.depth(t.lead.position) === 1) { looked++; check(game.mines.at(game.camera.position), `camera in the rock at ${t.s.toFixed(0)} m, by ${passed.at(-1)}`); }
    }
    if (done()) return true;
  }
  return false;
}
await frames(8);
game.rig.setMode('chase');
t.auto = false; t.dir = 1;
set('mine', 'branch'); set('j1', 'branch');
check(await go(200, () => passed.at(-1) === 'mouth'), 'to the mouth');
const inward = t.frameAt(t.s - 1, {}).tan.clone();
check(await go(300, () => passed.filter(p => p === 'j1.branch').length === 2), 'round again to the first junction');
await go(20, () => !t.occupies(sw('j1')));
set('j1', 'straight');
check(await go(500, () => passed.at(-1) === 'j3.branch'), 'round by the ore');
check(await go(300, () => passed.at(-1) === 'mouth' && passed.includes('ore')), 'out to the mouth');
check(t.frameAt(t.s - 1, {}).tan.dot(inward) < -0.9, 'facing out');
check(await go(120, () => passed.at(-1) === 'stdEnd'), 'over the changer');
check(!t.derailed && !game.clashes && looked > 60, `derailed ${!!t.derailed}, clashes ${game.clashes}, looked ${looked}`);
return { ok: !failed.length, failed, passed, looked };
```

- [ ] **Step 2: Run it** as its header says: `ok: true`. If a view is in the rock, or a check cannot be made as written, find out why before changing it.

- [ ] **Step 3: Stills,** each `scene=scene-mine-test&time=12&step=0` and:

| Name | And | What it should show |
|---|---|---|
| `loops-j1-cab` | `stand=j1,-10&cam=cab` | dark: the first junction by the beam, its lever and the points' lamp (white) |
| `loops-j0-back` | `at=j0,18,0,2.5,180,0&lit=1` | from inside, looking out at `j0`: the two galleries, the nose of rock between them, a bay each side, no timber on either road |
| `loops-lost-join` | `stand=lost,78&cam=cab&lit=1` | in the loop, 13 m short of where it joins at `j0`: the main gallery opening beside it, no hole, no grass or sky |
| `loops-ore` | `at=ore,0,2.5,3,90,0` | the ore cavern across, glowing |
| `loops-ore-join` | `stand=ore,97&cam=cab&lit=1` | in the turning loop, 13 m short of `j3` |
| `loops-j3-back` | `at=j3,9,0,2.5,180,0&lit=1` | back at `j3` from its straight leg |
| `loops-out` | `points=mine:branch&warp=127` | the train coming out of the mouth engine first (in Node, on Auto, it reached the mouth's label at 128 s: move `warp` by a few seconds until it is seen) |
| `loops-brick` | `at=j0,18,0,2.5,180,0&lit=1&track=brick` | the same in the brick look |

- [ ] **Step 4: The map.** A page script under `scratch/` that opens the map (`document.querySelector('#map')` and the Map button's click, as a player would), and its page picture before and after `game.mines.light(true)`: dark, nothing past the mouth; lit, both loops.

- [ ] **Step 5: `?drive=`.** `scene=scene-mine-test&points=mine:branch&drive=0.25&warp=60`: does the train go into the mine now? Put the entry in `docs/agents/known-gaps.md` right by what is seen.

- [ ] **Step 6: Notes.**
  - `docs/agents/checking.md`, the paragraph on the mine test line: the script, and `loops-j0-back`, `loops-lost-join` and `loops-ore-join` among the stills to take.
  - `generators/INSTRUCTIONS.md`, where it says what a mine's roads must keep: a road may come back into another at points; a loop is longer from points to points than the longest train that can come in; two sets of points stand toe to toe with at least 23 m between them; the points that lead to a mine with a turning loop off a running line are named in the layout's `trail`; points in a mine have names that say nothing (the desk shows them).
  - `docs/agents/track.md`, "Mines", a paragraph "Loops": how each is laid and closed, and why `trail` is needed outside (without it, `buildBlocks` takes the line outside for one worked both ways and signals it both ways).
  - `docs/agents/known-gaps.md`: what was seen in stills only and not watched moving; not driven by hand; the speed boards ("10") in the mine are two still, at `j1` in the bay and past it in the rock, and none faces a train coming out.
  - The roadmap, at Plan 4's maze, its "way out" and row 50, one line each: wrong roads may come round again; the ore road turns a train, so "every road ends in buffers" and "the only way there is" no longer hold; on Auto the way out is the straight leg at every points met at the toe (that is how a layout must be laid); whether the yard's wye is still needed is Plan 4's to settle; radius 36 is studs, 10.3 m.

- [ ] **Step 7: `tests/mine.test.mjs` and `tests/agents-doc.test.mjs`,** capped, pass; `wc -c AGENTS.md` is under 30,000.

- [ ] **Step 8: Commit:** `The mine's loops driven and looked at in the page, and what a mine with loops must keep to`.

---
## Self-review

| The design says | Where |
|---|---|
| A wrong road comes back before the first junction, facing in | Task 1 (line; "brings a train back to the first junction facing in") |
| The ore road turns the train; out head first, wagon behind | Task 1 ("driven round the turning loop, either way") |
| At least one dead end; three or four junctions | Task 1 (`worked`; four sets of points, three of them choices on the way in) |
| Cave closed and out of every bore where galleries meet | Task 1 (the tests there are, on the new line; the timber test) |
| One section | Task 1 (`sectionOf(track).size` is 1) |
| No wrong choice costs minutes of backing | Laps of 111 m and more, about a minute at 2 m/s; `worked` is one short dead end |
| No loop strands a train or fouls itself | Task 2 (points pushed over); Task 1 (loop lengths); a train longer than a loop: known gap |
| The points' lamps are the clue | Task 2 |
| The player is told nothing | Global Constraints; names of points |
| Whether a train may come back on to its own track; closing the loops | "What the probes found", 1 and 2 |
| The way out on Auto; the wye; where the loops lie in Thornfield | Notes for Plan 4 (Task 3); not built here |
| Two round-again loops | The test mine has one, as the design says. `compile` took 7 ms with five one after another (a probe) |

Names are the same in all tasks: `j0`–`j3`, `lost`, `worked`, `ore`, `JUNCTIONS`, `driven`, `_setPoints`, `SET_AHEAD`, `spanOf(other, way)`.

**Run for this plan, on a copy of 5def141:** the layout, signal and world checks; `tests/mine.test.mjs` with every change here (71 pass; with `src/train.js` as at 5def141 the three of Task 2 fail, and with `src/mine-look.js` as at 5def141 the timber test fails); with the changes to the points and the timber, `gauge`, `signals`, `train-parts`, `through`, `routes`, `run-world`, `thornfield`, `atomic`, `limits` and `breakdown` pass, and `run-world` for 1,200 s prints the same for the three worlds.

**Not run:** anything in a browser (stills, the baseline; `tools/mine-checks/loops.js` ran in Node only, on a stand-in with no picture); the whole suite; anything against the wagons plan's code, which was being written (its `spanOf` was judged from its plan, and the one here was tried alone, without its callers). The anchors in `src/train.js` and `src/mine-look.js` are quoted from 5def141; the wagons plan edits `src/train.js`, so look for the text.
