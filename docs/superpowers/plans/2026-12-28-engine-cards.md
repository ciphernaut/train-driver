# Engine Cards Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every engine has a World's Fair collectable card (picture, type, figures as bars, what it burns, how it is driven, what it gives off, its gauge), today's sliders are on the card's back, and a "Cards" button opens the player's collection.

**Architecture:** The facts live in each `src/roster.js` entry and are read through one function, `engineFacts`, by the card now and by the mission's rules later. A pure module, `src/collection.js`, decides which cards the player has, their numbers and everything a card's front prints; `src/card.js` and a new `src/cards.js` only draw what it says. What the player has found, seen and earned is kept in `src/settings.js`; each engine pack gets a `portrait.png` made from its own model by a headless-Chrome tool.

**Tech Stack:** three.js, plain ES modules, plain DOM and CSS in `index.html`, no build step. Tests: `node --test`. Pictures: headless Chrome through `tools/`.

**Spec:** `docs/superpowers/specs/2026-12-27-engine-cards-design.md` (approved). Read it and `AGENTS.md`, `docs/agents/engines.md` and the first section of `docs/agents/checking.md` before starting any task. The mission that will use this is `docs/superpowers/specs/2026-12-27-radium-mission-design.md`; build nothing of it here.

## Global Constraints

- The look is the World's Fair card. No footer count, no "of 24", no "?" card, no blank, no total anywhere. A hidden engine has no card and leaves no gap in the numbers.
- No engine carries the "Can be improved" seal unless `?improve=` in the address (later, the mission) says so.
- No change to any engine's figures or to how an engine drives.
- No web fonts and nothing fetched from outside: the game is played over plain http on a local network. Nothing may need a secure context.
- Text the player typed (an engine's name) goes into the page by `textContent` or `value`, never `innerHTML`.
- Tests import `assert` from `'./assert.mjs'`, never `node:assert`, and compare small values only.
- **Never run `npm test` or `node --test` uncapped.** One file: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`. The whole suite: the same with `-p MemoryMax=12G` and `timeout -s KILL 420 npm test`. Below, "run capped" means this.
- Server: start your own from this checkout, `node serve.mjs 8126`, in the background, and stop only that one. `PORT=8126` goes before every tool below.
- **Baseline** (every task that changes `src/`): `PORT=8126 tools/baseline.sh check > scratch/baseline-check.log 2>&1`, read only with `grep -cE '^PASS' scratch/baseline-check.log` (27) and `grep -E '^FAIL' scratch/baseline-check.log` (nothing). `scratch/baseline/` is already recorded: never re-record it for this work, since nothing here changes an engine, a sound or the 3D view.
- **Stills:** headless Chrome takes 143 px off the window's height, so a page of 1280 by 720 is `SIZE=1280,863` and the tablet's, 1024 by 768, is `SIZE=1024,911`. Look at `scratch/shots/<name>.page.png` (the page), not `<name>.png` (the 3D view alone). Open every still and say in the report what is in it.
- Commit at the end of each task; never push. A new limit or unchecked thing goes into `docs/agents/known-gaps.md`, and a change the player notices into `src/changelog.js`, in the same commit. `AGENTS.md` stays under 30,000 bytes (it is 26,304).

## Review Focus

1. "Back to defaults" on the settings panel: resets the sliders and keeps the cards. Today it empties `found` too (`src/ui.js:114`). Test in Task 2.
2. A player who found Brass Halcyon before cards existed (`found` kept, nothing else): has its card at the next start, numbered before anything met later. Test in Task 2.
3. The same engine on several trains (Thornfield runs two Ashby Belles): a figure changed on a card is changed on every one of them, running or on shed. Tests in Tasks 3 and 7.
4. Following something with no card of its own (`?loco=train-cc0-transit-01`, the stand-in engine, a hidden engine named in the address): the card opens with what is known, no number, no broken picture, no error. Tests in Tasks 3 and 6.
5. An engine named with 28 wide letters or with `<b>`: printed as typed, inside the card. Check in Task 6.

## Decisions made here

The design left these to the builder:

- **Portraits:** 720 by 360 PNG on a transparent ground, so the rays show through without tinting the engine. (The design's "plain light ground" was for a multiply blend, which would turn every engine orange.)
- **The portrait is not named in the manifest:** it is always `packs/<id>/portrait.png`. Generators write manifests and cannot take pictures, and a generator must still rebuild its own files byte for byte.
- **Cards button:** in the top bar, after Map. No key: every letter is taken. The collection is a panel like the map, and its grid scrolls up and down.
- **Turning over:** a "Turn over" button; the new face widens in over 160 ms, or at once under `prefers-reduced-motion`.
- **"Seen"** is kept in the setting `met`, a list in the order engines were come upon, found or only seen. The name `seen` is taken: it is the changelog's.
- **The seal** sits in the picture's cut corner, not at the foot of the card, where it would cover the facts.
- **Addresses:** `?seen=`, `?improve=<pack>:can|done`, `?cards=1|<pack>`, `?card=back`.
- **"The line it belongs to"** is in no data today. Task 1 gives each engine one, from where its layouts run it. These are proposals, like the facts were.

## File Structure

| File | Responsibility |
|---|---|
| `src/roster.js` | Each engine's `card` facts; `engineFacts`; `giveTo` |
| `src/settings.js` | What has been found, met and improved: kept, or said by the address; `resetSettings` |
| `src/collection.js` (new) | Which cards there are, their numbers, what a front prints, where the portrait is. Pure: no three.js, no DOM |
| `src/card.js` | Draws one card: `cardFace` (front) and `buildCard` (front, back, turning) |
| `src/cards.js` (new) | The collection panel: grid, one card opened large. DOM only |
| `src/main.js`, `src/ui.js`, `index.html` | Wiring, the button, the styles |
| `tools/portrait.html`, `tools/portrait.sh` (new) | Make a pack's portrait |
| `tools/portraits.json` (new) | The sha256 of the model each portrait was made from |
| `packs/<engine>/portrait.png` (new, 12) | The pictures |
| `tools/card-checks/*.js` (new) | Scripts for `tools/page-eval.sh` that work the cards |
| `tests/collection.test.mjs`, `tests/portraits.test.mjs` (new), `tests/settings.test.mjs` | Tests |

---

### Task 1: The facts in the roster

**Files:**
- Modify: `src/roster.js` (the comment at the top; every entry of `ROSTER`; a function after `asBuilt`), `docs/agents/engines.md`
- Create: `tests/collection.test.mjs`

**Interfaces:**
- Consumes: `canSet(meta)` from `src/gauge.js`, which gives `['standard']`, `['narrow']` or `['standard', 'narrow']`.
- Produces:
  - `ROSTER[id].card = { type, line, burns, drivenBy, givesOff, gives, boiler?, gauge, improvement? }`
  - `TYPES = ['Steam', 'Turbine', 'Propeller', 'Gyroscope', 'Atomic', 'Air']`, `GIVES = ['smoke', 'fumes', 'steam', 'none']`
  - `engineFacts(id, state = null, roster = ROSTER)` → `null` for an engine with no `card`, else `{ type, line, burns, drivenBy, givesOff, gives, boiler, gauge, seal, earned }`. `boiler` and `seal` are booleans, `earned` a string or null. `state` is `null`, `'can'` or `'done'`.

The values, exactly:

| Pack | type | line | burns | drivenBy | givesOff | gives | boiler | gauge |
|---|---|---|---|---|---|---|---|---|
| `train-loco-pacific` | Steam | Ashby Vale | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-garratt` | Steam | Corvane Steelworks | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-steampunk` | Steam | Thornfield Main Line | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-saddle` | Steam | Ashby Vale | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-works-tank` | Steam | Corvane Steelworks | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-crane-steam` | Steam | Thornfield Main Line | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-br01` | Steam | Ashby Vale | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-soviet` | Steam | Thornfield Main Line | coal | steam in cylinders | smoke and steam | smoke | true | `['standard']` |
| `train-loco-turbine` | Turbine | Thornfield Main Line | coal | a steam turbine | smoke and steam | smoke | true | `['standard']` |
| `train-loco-prop` | Propeller | Thornfield Main Line | naphtha | an air propeller | fumes | fumes | — | `['standard']` |
| `train-loco-gyro` | Gyroscope | Thornfield Main Line | nothing | a spun flywheel | nothing | none | — | `['standard', 'narrow']` |
| `train-loco-atomic` | Atomic | Thornfield Main Line | refined radium | an atomic pile, steam to pistons | vented steam | steam | — | `['standard']` |

`train-loco-atomic` alone also has `improvement: { until: { burns: 'refined radium: none aboard' }, earned: 'Fuelled' }`.

State rules: in state `'can'`, `seal` is true and the fields in `improvement.until` replace the engine's own. In `'done'`, `earned` is `improvement.earned`. An engine with no `improvement`, or any other state, reads as built.

- [ ] **Step 1: Write the failing tests** in `tests/collection.test.mjs`:

```js
test('every engine in the roster has its facts, a type and a class', () => {
  for (const [id, e] of Object.entries(ROSTER)) {
    assert.ok(TYPES.includes(e.card?.type), `${id}: type`);
    assert.ok(GIVES.includes(e.card.gives), `${id}: class`);
    assert.ok(WORLDS.some(w => w.name === e.card.line), `${id}: line`);      // src/worlds.js
    for (const f of ['burns', 'drivenBy', 'givesOff']) assert.ok(e.card[f]?.length > 2, `${id}: ${f}`);
  }
});
test('the gauge on the card is the gauge of the pack', () => {
  for (const [id, e] of Object.entries(ROSTER)) assert.deepEqual(e.card.gauge, canSet(manifest(id)), id);
});
test('an engine that gives off nothing has no exhaust outlet in its pack', () => {
  for (const [id, e] of Object.entries(ROSTER)) if (e.card.gives === 'none') assert.equal((manifest(id).train.exhausts || []).length, 0, id);
});
test('a boiler a hose could be put to: the coal engines and no other', () => {
  for (const [id, e] of Object.entries(ROSTER)) assert.equal(engineFacts(id).boiler, e.card.burns === 'coal', id);
});
test('a fact depends on the state: Radium Queen', () => {
  const q = s => engineFacts('train-loco-atomic', s);
  assert.deepEqual([q().burns, q().seal, q().earned], ['refined radium', false, null]);
  assert.deepEqual([q('can').burns, q('can').seal, q('can').earned], ['refined radium: none aboard', true, null]);
  assert.deepEqual([q('done').burns, q('done').seal, q('done').earned], ['refined radium', false, 'Fuelled']);
  assert.equal(q('can').gives, 'steam');
});
test('a state changes nothing on an engine with no improvement; an unknown pack has no facts', () => {
  assert.deepEqual(engineFacts('train-loco-gyro', 'can'), engineFacts('train-loco-gyro'));
  assert.equal(engineFacts('no-such-pack'), null);
});
```

`manifest(id)` is a helper in the test that reads `../packs/<id>/manifest.json`; the manifest of `train-br01` is committed although its model is not.

- [ ] **Step 2: Run capped** `tests/collection.test.mjs`. Expected: FAIL, `TYPES` is not exported.
- [ ] **Step 3: Implement** in `src/roster.js`. The top comment gains a paragraph: what `card` holds, that rules read `gives`, `boiler` and `gauge` through `engineFacts` and never through the words, and that `card.gauge` is what the pack runs on, while `facts.gaugeMm` is the real class's and is for the voice.
- [ ] **Step 4: Run capped** `tests/collection.test.mjs`, then the whole suite. Expected: PASS. Run `node tools/check-voices.mjs`: exit 0 and the same matches as before the change.
- [ ] **Step 5: Notes.** `docs/agents/engines.md`: where its first part says to add a roster entry with a new locomotive pack, say that the entry needs `card` too, and that a test compares its gauge with the pack.
- [ ] **Step 6: Baseline.**
- [ ] **Step 7: Commit.** `git commit -m "Each engine's card facts in the roster: what it burns, how it is driven, what it gives off, its gauge"`

### Task 2: What the player has found, seen and earned

**Files:**
- Modify: `src/settings.js` (`DEFAULTS` near line 30; the `?found=` block, lines 65 to 76), `src/ui.js:114`, `docs/agents/urls.md`, `docs/agents/engines.md` ("Engines to be found, and amnesia"), the URL comment in `src/main.js`, `docs/agents/known-gaps.md`
- Test: `tests/settings.test.mjs`

**Interfaces:**
- Produces, from `src/settings.js`:
  - `hasFound(id)`, `markFound(id)`: names and meaning as now; `markFound` also marks the engine met.
  - `hasMet(id)` → boolean: found or seen. `markSeen(id)`: met, not found.
  - `gotCards()` → `string[]`: the pack ids come upon, in order, no duplicates.
  - `improvementOf(id)` → `null | 'can' | 'done'`; `setImprovement(id, state)`, where `null` takes the mark away.
  - `resetSettings()`; `NOT_RESET: string[]`.
- New `DEFAULTS`: `met: ''` (ids with commas between) and `improve: ''` (`<id>:can,<id>:done`).

Rules:
- `gotCards()` is the found ids that are not in `met`, in `found`'s order (they were found before `met` was kept), then `met`.
- If the address has any of `?found=`, `?seen=` or `?improve=`, all three come from the address for the visit, one not given counts as `none`, and nothing marked on the visit is kept. The order is then `found`'s ids followed by `seen`'s.
- An entry of `improve` that is not `<id>:can` or `<id>:done` is ignored, in the address and in storage.
- `NOT_RESET = ['world', 'loco', 'trainCount', 'grow', 'growLong', 'found', 'met', 'improve', 'seen']`. `resetSettings()` sets every other setting to its default, and `src/ui.js:114` calls it in place of its own loop. This mends a fault: today the button also forgets what was found and which changes were shown.

- [ ] **Step 1: Write the failing tests** in `tests/settings.test.mjs` with its `visit()` helper. `forgetAll` walks the store by `length` and `key(i)`, which the helper's stand-in lacks: add both to it.

```js
const KEY = 'train-driver:settings', kept = o => ({ [KEY]: JSON.stringify(o) });
test('found before there were cards: the engine is met, ahead of what is met later', async () => {
  const s = await visit('', kept({ found: 'train-loco-gyro' })).settings;
  assert.deepEqual(s.gotCards(), ['train-loco-gyro']);
  s.markSeen('b');
  assert.deepEqual(s.gotCards(), ['train-loco-gyro', 'b']);
});
test('seen is not found; found later, it keeps its place', async () => {
  const stored = {}, s = await visit('', stored).settings;
  s.markSeen('a'); s.markFound('b'); s.markSeen('a');
  assert.deepEqual([s.hasMet('a'), s.hasFound('a'), s.hasFound('b')], [true, false, true]);
  s.markFound('a');
  assert.deepEqual(s.gotCards(), ['a', 'b']);
  assert.deepEqual((await visit('', stored).settings).gotCards(), ['a', 'b']);      // kept for the next visit
});
test('the address says found, seen and improved together for one visit, and nothing is kept', async () => {
  const { settings, writes } = visit('?seen=b,a', kept({ found: 'x', met: 'x,y', improve: 'x:can' })), s = await settings;
  assert.deepEqual([s.gotCards(), s.hasFound('x'), s.improvementOf('x')], [['b', 'a'], false, null]);
  s.markFound('c'); s.setImprovement('c', 'done');
  assert.deepEqual([s.gotCards(), s.improvementOf('c'), writes.length], [['b', 'a', 'c'], 'done', 0]);
});
test('?found= and ?seen= together: the found first, none twice', async () => {
  assert.deepEqual((await visit('?found=a&seen=b,a').settings).gotCards(), ['a', 'b']);
  assert.deepEqual((await visit('?found=none', kept({ met: 'x' })).settings).gotCards(), []);
});
test('an improvement is kept, changed and taken away; nonsense is ignored', async () => {
  const stored = {}, s = await visit('', stored).settings;
  s.setImprovement('q', 'can'); s.setImprovement('r', 'can'); s.setImprovement('q', 'done');
  const again = await visit('', stored).settings;
  assert.deepEqual([again.improvementOf('q'), again.improvementOf('r')], ['done', 'can']);
  again.setImprovement('r', null);
  assert.equal(again.improvementOf('r'), null);
  const odd = await visit('?improve=q,r:maybe,:can,t:can').settings;
  assert.deepEqual(['q', 'r', '', 't'].map(odd.improvementOf), [null, null, null, 'can']);
});
test('back to defaults keeps what was found, met and earned, and the changes shown', async () => {
  const mine = { found: 'a', met: 'a,b', improve: 'b:can', seen: 5, world: 'scene-steelworks' };
  const s = await visit('', kept({ ...mine, sndWind: 1.5 })).settings;
  s.resetSettings();
  assert.equal(s.settings.sndWind, s.DEFAULTS.sndWind);
  for (const [k, v] of Object.entries(mine)) assert.equal(s.settings[k], v, k);
});
test('amnesia forgets the collection', async () => {
  const stored = kept({ found: 'a', met: 'a,b', improve: 'b:done' });
  const s = await visit('', stored).settings;
  s.forgetAll(); s.markSeen('c');
  assert.deepEqual(Object.keys(stored), []);
  assert.deepEqual((await visit('', stored).settings).gotCards(), []);
});
```

- [ ] **Step 2: Run capped** `tests/settings.test.mjs`. Expected: the seven new tests FAIL, the old ones pass.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run capped** `tests/settings.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Notes.** `docs/agents/urls.md` and the comment in `src/main.js`: `?seen=<pack>,...` and `?improve=<pack>:can|done,...` beside `?found=`, and that any one of the three speaks for all. `docs/agents/engines.md`: `met` and `improve` beside `found`. `docs/agents/known-gaps.md`: nothing in the game calls `markSeen` or `setImprovement` yet; the first mission will.
- [ ] **Step 6: Baseline.**
- [ ] **Step 7: Commit.** `git commit -m "Engines seen and improvements earned are kept beside those found; Back to defaults no longer forgets them"`

### Task 3: Which cards, their numbers, and what a front prints

**Files:**
- Create: `src/collection.js`
- Modify: `src/roster.js` (`giveTo`, after `keep`), `AGENTS.md` (Layout table: a row for `src/collection.js`)
- Test: `tests/collection.test.mjs`

**Interfaces:**
- Consumes: `engineFacts` (Task 1); `asBuilt`, `engineFor`, `RANGE`, `FIELDS`; `oldTip`, `MPH`, `bothUnits` from `src/limits.js`.
- Produces, from `src/collection.js`:
  - `cardIds(got = [], roster = ROSTER)` → `string[]`: entries without `toFind`, in the roster's order, then those of `got` that have `toFind`, in `got`'s order, each once. An id the roster does not have is left out.
  - `cardNumber(id, got = [], roster = ROSTER)` → 1-based place in `cardIds`, or `null`.
  - `cardFront(engine, { number = null, state = null } = {})` →
    `{ id, name, type, number, sub, bars: [{ field, label, figure, share }], facts: [{ label, words }], explorer, altered, seal, earned }`.
- Produces, from `src/roster.js`: `giveTo(engines, engine)`: copies `name` and the four `FIELDS` from `engine` to every one of `engines` with the same `id`. A null among them is passed over.

What a front says:
- `name` is `engine.name`, the player's. `sub` is wheels and line joined by ` · `, an empty one left out. `type` is `''` with no facts.
- `bars`, in `FIELDS` order, labelled `Power`, `Pull`, `Speed`, `Weight`, are always the figures as built: `5,220 kW`, `400 kN`, `150 km/h · 93 mph` (`bothUnits(topKmh / 3.6)`), `326.5 t`, thousands with a comma (`toLocaleString('en-GB')`). `share` is `(built - least) / (most - least)` from `RANGE`, 0 to 1.
- `facts`, labelled `Burns`, `Driven by`, `Gives off`, `Gauge`; the gauge's words are its list joined by ` and `. `[]` for an engine with no `card`.
- `explorer`: for an engine with `oldTrack`, `Rail explorer: stands 30 mph on disused track`, the speed worked out as `src/card.js:27` does today; else `null`.
- `altered` is true if any of the four figures differs from as built. A changed name alone is not altered.

- [ ] **Step 1: Write the failing tests:**

```js
const HAD = ['train-loco-pacific', 'train-loco-garratt', 'train-loco-steampunk', 'train-loco-saddle', 'train-loco-works-tank', 'train-crane-steam', 'train-br01', 'train-loco-soviet', 'train-loco-prop', 'train-loco-turbine', 'train-loco-atomic'];
test('an engine that need not be found is had from the start; a hidden one has no card and leaves no gap', () => {
  assert.deepEqual(cardIds([]), HAD);
  assert.equal(cardNumber('train-loco-gyro', []), null);
  assert.equal(cardNumber('train-loco-turbine', []), 10);
});
test('an engine met has a card, numbered after those had, in the order met; nonsense and doubles are left out', () => {
  assert.deepEqual(cardIds(['gone', 'train-loco-gyro', 'train-loco-pacific', 'train-loco-gyro']), [...HAD, 'train-loco-gyro']);
  const roster = { a: {}, h1: { toFind: true }, b: {}, h2: { toFind: true } };
  assert.deepEqual(cardIds(['h2', 'h1'], roster), ['a', 'b', 'h2', 'h1']);
  assert.equal(cardNumber('h1', ['h2', 'h1'], roster), 4);
});
test('the front of Radium Queen', () => {
  const f = cardFront(engineFor('train-loco-atomic'), { number: 11 });
  assert.deepEqual([f.name, f.type, f.number, f.sub], ['Radium Queen', 'Atomic', 11, '6-8-6 · Thornfield Main Line']);
  assert.deepEqual(f.bars.map(b => [b.label, b.figure]), [['Power', '5,220 kW'], ['Pull', '400 kN'], ['Speed', '150 km/h · 93 mph'], ['Weight', '326.5 t']]);
  assert.ok(Math.abs(f.bars[0].share - 5200 / 5980) < 1e-9);
  assert.deepEqual(f.facts.map(x => [x.label, x.words]), [['Burns', 'refined radium'], ['Driven by', 'an atomic pile, steam to pistons'], ['Gives off', 'vented steam'], ['Gauge', 'standard']]);
  assert.deepEqual([f.explorer, f.altered, f.seal, f.earned], [null, false, false, null]);
});
test('a state reaches the front', () => {
  const f = cardFront(engineFor('train-loco-atomic'), { state: 'can' });
  assert.deepEqual([f.facts[0].words, f.seal], ['refined radium: none aboard', true]);
  assert.equal(cardFront(engineFor('train-loco-atomic'), { state: 'done' }).earned, 'Fuelled');
});
test('altered figures do not change the figures printed, and a new name is not an altered figure', () => {
  const built = cardFront(engineFor('train-loco-pacific')), mine = { ...engineFor('train-loco-pacific'), name: 'Mabel' };
  assert.deepEqual([cardFront(mine).name, cardFront(mine).altered], ['Mabel', false]);
  mine.powerKW = 3000;
  assert.equal(cardFront(mine).altered, true);
  assert.deepEqual(cardFront(mine).bars, built.bars);
});
test('Brass Halcyon runs on both gauges and is a rail explorer', () => {
  const f = cardFront(engineFor('train-loco-gyro'));
  assert.equal(f.facts[3].words, 'standard and narrow');
  assert.equal(f.explorer, 'Rail explorer: stands 30 mph on disused track');
});
test('an engine with no entry in the roster still has a front', () => {
  const f = cardFront(engineFor('train-cc0-transit-01'));
  assert.deepEqual([f.name, f.type, f.number, f.sub, f.facts, f.bars.length], ['Engine', '', null, '', [], 4]);
});
test('a change is given to every engine of the same pack', () => {
  const a = engineFor('train-loco-pacific'), b = engineFor('train-loco-pacific'), c = engineFor('train-loco-saddle');
  giveTo([a, null, b, c], { ...a, name: 'Mabel', topKmh: 90 });
  assert.deepEqual([a.name, b.name, b.topKmh, c.name, c.topKmh], ['Mabel', 'Mabel', 90, 'Cinder', 65]);
});
```

- [ ] **Step 2: Run capped** `tests/collection.test.mjs`. Expected: FAIL, `src/collection.js` not found.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run capped** `tests/collection.test.mjs`, then the whole suite. Expected: PASS.
- [ ] **Step 5: Baseline.**
- [ ] **Step 6: Commit.** `git commit -m "Which cards the player has, their numbers and what a card's front says (src/collection.js)"`

### Task 4: Portraits: the tool, the contract and our own nine

**Files:**
- Create: `tools/portrait.html`, `tools/portrait.sh`, `tools/portraits.json`, `tests/portraits.test.mjs`, nine `packs/<id>/portrait.png`
- Modify: `src/collection.js`, `generators/INSTRUCTIONS.md` (lines 6 to 17), `AGENTS.md` ("Asset packs"; the `tools/` row), `docs/agents/checking.md`

**Interfaces:**
- Produces, from `src/collection.js`: `PORTRAIT = { widthPx: 720, heightPx: 360 }`; `portraitUrl(id, roster = ROSTER)` → `./packs/<id>/portrait.png`, or `null` for an id not in the roster.
- Produces: `PORT=<port> tools/portrait.sh <pack id>... | all`. It writes `packs/<id>/portrait.png` through the dev server's PUT (allowed from this machine into `packs/` and `scratch/`), records the sha256 of the pack's `model.glb` in `tools/portraits.json` (`{ "<id>": "<hex>" }`, keys sorted), prints one line a pack, and exits 1 if any failed.

The nine: `train-loco-pacific`, `-garratt`, `-steampunk`, `-saddle`, `-turbine`, `-prop`, `-gyro`, `-atomic`, and `train-crane-steam`. (`provenance.sourceType` is `generated` in these and `third-party` in the other three.)

How the picture is made (`tools/portrait.html?id=<pack>`, built like `tools/import-model.html`, with its import map):
- Load `/packs/<id>/manifest.json` and its `files.model` with `GLTFLoader`; the model as built, +Z forward. Not `loadPackVehicle`: its paths are relative to the page.
- `WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })`, clear alpha 0, pixel ratio 1, 720 by 360, ACES tone mapping, exposure 1.1. No ground, track or shadow under the engine.
- Light: `/assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr` as `scene.environment` through `PMREMGenerator`, its pixels first clamped to 60 as `src/main.js` does (or metal renders black), and one `DirectionalLight` of intensity 2.5 from the camera's upper left.
- Camera: `PerspectiveCamera` with fov 18, from the front three-quarter: 38° round from +Z towards +X, 9° up. Fit it so the projected corners of every mesh's bounding box fill 94% of the width or 90% of the height, whichever comes first, centred: work out the extent, move the camera and its target, four times over.
- Render once, `toBlob('image/png')`, PUT the picture, then PUT `scratch/portraits/<id>.done` holding `{ id, triangles }` or `{ id, error }`.

`tools/portrait.sh` starts headless Chrome as `tools/import-model.sh` does (profile `scratch/chrome-portrait`, `--remote-debugging-port=0`, no `--virtual-time-budget`), deletes the old `.done` first, waits up to 60 s for the new one, and kills only the Chrome it started. `all` is `Object.keys(ROSTER)`.

- [ ] **Step 1: Write the failing test** in `tests/portraits.test.mjs`:

```js
const engines = Object.keys(ROSTER).filter(id => manifest(id).provenance.sourceType === 'generated');   // Task 5 takes the filter off
test('every engine has a portrait of the right size, with a clear ground', () => {
  for (const id of engines) {
    const file = new URL(`../packs/${id}/portrait.png`, import.meta.url);
    assert.ok(fs.existsSync(file), `${id}: no portrait: PORT=<port> tools/portrait.sh ${id}`);
    const png = fs.readFileSync(file);
    assert.equal(png.toString('latin1', 1, 4), 'PNG', id);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[25]], [PORTRAIT.widthPx, PORTRAIT.heightPx, 6], `${id}: width, height, colour with alpha`);
    assert.ok(png.length < 500_000, `${id}: ${png.length} bytes`);
  }
});
test('every portrait was made from the model the pack has now', () => {
  for (const id of engines) {
    const model = new URL(`../packs/${id}/model.glb`, import.meta.url);
    if (!fs.existsSync(model)) continue;            // train-br01's model is not in the repository
    assert.equal(sha256(fs.readFileSync(model)), made[id], `${id}: the model has changed: PORT=<port> tools/portrait.sh ${id}`);
  }
});
test('the portrait of an engine not in the roster is none', () => {
  assert.equal(portraitUrl('train-loco-gyro'), './packs/train-loco-gyro/portrait.png');
  assert.equal(portraitUrl('train-cc0-transit-01'), null);
});
```

- [ ] **Step 2: Run capped** `tests/portraits.test.mjs`. Expected: FAIL.
- [ ] **Step 3: Implement** the page, the script and the two exports, and make the nine portraits.
- [ ] **Step 4: Look at all nine.** In each: the whole engine, nothing cut off at an edge; its front towards the viewer and to one side; metal lit, not black; the ground clear. If one fails for its shape (the 26 m Garratt, the 4.8 m trolley), change the one common angle or light, not one engine's, and make all nine again. Say what each looks like.
- [ ] **Step 5: Show it comes out the same.** Copy one portrait to `scratch/`, make it again, then `uv run tools/same-picture.py <copy> packs/<id>/portrait.png --most 0.001`. Expected: exit 0.
- [ ] **Step 6: The contract, in this same commit.** In `generators/INSTRUCTIONS.md`, "What to deliver" gains the line `packs/<id>/portrait.png   (an engine only) the picture on its card, made afterwards by tools/portrait.sh`, and the sentence about `node generators/<id>.mjs` ends "must recreate the script's two files exactly". Add: the generator does not make the portrait, because it runs no browser; whoever checks the pack by eye runs `tools/portrait.sh <id>` after every change to the model; the manifest does not name it and `schemaVersion` does not change; the engine's roster entry needs `card`. `AGENTS.md`, "Asset packs": one sentence saying the same. `docs/agents/checking.md`: the command, and that the test fails when a model is newer than its portrait.
- [ ] **Step 7: Run capped** the whole suite. Expected: PASS. **Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "A portrait kept with each engine's pack, made from its model by tools/portrait.sh"`

### Task 5: Portraits of the three imported engines

**Files:**
- Create: `portrait.png` in `packs/train-loco-soviet/`, `packs/train-br01/`, `packs/train-loco-works-tank/`
- Modify: `tests/portraits.test.mjs`, `tools/portraits.json`, `tools/build-site.sh` (lines 10 and 22), `tools/make-demo.sh` (its comment), `assets/CREDITS.md`, `docs/agents/known-gaps.md`

**Interfaces:**
- Consumes: `tools/portrait.sh` (Task 4).
- Produces: a portrait for every id in `ROSTER`, in the repository and in the published copy.

Harrow Vale's model (`packs/train-br01/model.glb`, 29 MB) is git-ignored and missing from this checkout. Copy it, and leave it uncommitted: `cp -n /home/paseo/projects-train-driver/packs/train-br01/model.glb packs/train-br01/model.glb`.

- [ ] **Step 1: Take the filter off** in `tests/portraits.test.mjs` (`const engines = Object.keys(ROSTER)`). **Run capped.** Expected: FAIL, `train-loco-works-tank: no portrait`.
- [ ] **Step 2: Make the three.** `PORT=8126 tools/portrait.sh train-loco-soviet train-br01 train-loco-works-tank`.
- [ ] **Step 3: Look at each,** beside Ashby Belle's. Seen in it: chimney end towards the viewer (an import may have been turned round); wheels and boiler told apart, not one black shape; no plinth, track or stray part in the frame; about as bright as our own. If one is too dark, `tools/portrait.html` takes `&light=<times>`, which multiplies both lights, and `tools/portrait.sh` holds a short list of the packs that need it and how much, so that `all` makes the same picture again. If one still looks poor, keep it, say so in `known-gaps.md`, and report it.
- [ ] **Step 4: The published copy.** `tools/build-site.sh` deletes the whole of `packs/train-br01`, which would leave Harrow Vale's card without its picture. Delete only its `model.glb` (`rm -f`), and mend the comments there and in `tools/make-demo.sh`. Check: `tools/build-site.sh scratch/site-cards`, then `ls scratch/site-cards/packs/train-br01` lists `portrait.png` and no `model.glb`; remove `scratch/site-cards`.
- [ ] **Step 5: Credits.** These portraits are pictures of CC BY models. In the first cell of the three rows in `assets/CREDITS.md`, after the model's path, add ` and its portrait.png` (with no further slash: `creditRows` in `src/ui.js` takes Harrow Vale's title from that cell).
- [ ] **Step 6: Run capped** the whole suite. Expected: PASS. `git status --short` shows no `model.glb`.
- [ ] **Step 7: Commit.** `git commit -m "Portraits of the three imported engines, and Harrow Vale's in the published copy"`

### Task 6: The card itself, front and back

**Files:**
- Modify: `src/card.js` (rewritten), `index.html` (the `#card` styles, lines 105 to 115), `src/main.js` (`buildCard` near line 572; `?card=` at line 612; the URL comment), `src/changelog.js`, `docs/agents/urls.md`, `docs/agents/known-gaps.md`, `AGENTS.md` (the `src/card.js` row)
- Create: `tools/card-checks/card.js`

**Interfaces:**
- Consumes: `cardFront`, `cardNumber`, `portraitUrl`, `PORTRAIT` (Tasks 3 and 4); `gotCards`, `improvementOf` (Task 2); `giveTo` (Task 3).
- Produces, from `src/card.js`:
  - `cardFace(front, { small = false } = {})` → a `div.tc`, or a `button.tc.small` that shows only the badge, number, picture, name and sub line.
  - `buildCard(onChange, { voiceLineFor = () => '', frontFor = cardFront, onHide = () => {} } = {})` → `{ node, open, show(engine, { back = false } = {}), hide() }`. `node` is `div.tc-holder[hidden]`: the front or the back, then a row with `Turn over` (`button.turn`) and `Close` (`button.close`). `hide()` calls `onHide`.
- Produces, in `src/main.js`: `frontFor(engine)`, `voiceLineFor(engine)`, `runners()` (every train on the line, hidden ones too, and those on shed, each once) and `onChange(engine)`. Task 7 uses all four.

Behaviour:
- `show` with another engine starts on the front. With the same engine object while open, it repaints and leaves the face as it is (the voices load after the card opens and call `show` again). `{ back: true }` opens on the back.
- The face that is not showing has `hidden`, so its sliders cannot be reached by Tab.
- The back holds everything today's panel does: the name (28 letters at most, `keydown` stopped), the four sliders with `built <n>`, `As built`, the "Figures from: … · Drive: …" line, and the voice line. The rail explorer line moves to the front.
- The front prints `altered` as `Its figures have been changed: see the back`. The type badge, number, portrait and facts are left out where `cardFront` gives none. A portrait that will not load is hidden (`error` on the image), leaving the rays.
- `onChange` in `src/main.js`: `giveTo` every runner's engine, then set the name of every runner whose engine has that `id`. Today only one train's name changes, and a second train of the same engine keeps its old figures until the next start.
- `tests/voices-drone.test.mjs:595` reads `src/main.js`: keep one statement of the form `cardVoiceLine(…, engine, voicesOn);`, and never write `voiceLine(` there.
- The holder keeps the id `card`, its place at the top left, G, the "Engine card" button and `?card=1`. `?card=back` opens it turned over.

The styles, in place of lines 105 to 115 of `index.html`. (The class is `tc` because `.card` belongs to the loading screen.) Colours: navy `#10213c`, bar ground `#1d3760`, cream `#f3ead6`, orange `#f2a03d`, dark orange `#e2752b`, teal `#3bb7a8`, small print `#8fa3c4`.

```css
.tc-holder { width: 340px; display: flex; flex-direction: column; gap: 8px; text-shadow: none; }
.tc-holder[hidden], .tc [hidden], .tc[hidden] { display: none; }
#card { position: fixed; top: 64px; left: 12px; max-height: calc(100vh - 76px); overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
body[data-view=console] #card { max-height: calc(100vh - 280px); }
body[data-view=scenery] #card { display: none; }
.tc { box-sizing: border-box; width: 100%; padding: 12px; border: 0; border-radius: 12px; background: #10213c; color: #f3ead6; text-align: left; box-shadow: 0 6px 18px #0007; backdrop-filter: none;
      font: 12.5px/1.3 Futura, "Century Gothic", "URW Gothic", "Trebuchet MS", "Gill Sans", system-ui, sans-serif; animation: tc-turn .16s ease-out; }
@keyframes tc-turn { from { transform: scaleX(.05); } }
@media (prefers-reduced-motion: reduce) { .tc { animation: none; } }
.tc .top { display: flex; justify-content: space-between; align-items: center; min-height: 22px; font-size: 11px; letter-spacing: .22em; text-transform: uppercase; color: #f2a03d; }
.tc .badge { border: 1.5px solid #3bb7a8; color: #3bb7a8; border-radius: 20px; padding: 2px 9px; }
.tc .pic { position: relative; height: 150px; margin-top: 8px; overflow: hidden; border-radius: 8px 8px 60px 8px; background: repeating-conic-gradient(from 0deg at 50% 100%, #f2a03d 0 6deg, #e2752b 6deg 12deg); }
.tc .pic img { display: block; width: 100%; height: 100%; object-fit: contain; }
.tc .name { margin: 9px 0 0; font-weight: 800; font-size: 23px; line-height: 1.05; letter-spacing: .12em; text-transform: uppercase; overflow-wrap: anywhere; }
.tc .sub { margin: 5px 0 8px; font-size: 11px; letter-spacing: .16em; text-transform: uppercase; color: #3bb7a8; }
.tc dl, .tc dt, .tc dd { margin: 0; }
.tc .bars div { display: grid; grid-template-columns: 60px 1fr 124px; align-items: center; gap: 8px; margin: 4px 0; }
.tc .bars dt { font-size: 11px; letter-spacing: .1em; text-transform: uppercase; }
.tc .bars i { display: block; height: 7px; border-radius: 4px; overflow: hidden; background: #1d3760; }
.tc .bars i b { display: block; height: 100%; min-width: 3px; background: linear-gradient(90deg, #3bb7a8, #f2a03d); }
.tc .bars dd { text-align: right; color: #f2a03d; font-variant-numeric: tabular-nums; }
.tc .facts { margin-top: 8px; padding-top: 7px; border-top: 1.5px solid #f2a03d; }
.tc .facts div { display: flex; gap: 8px; margin: 3px 0; }
.tc .facts dt { width: 78px; flex: none; padding-top: 1px; font-size: 11px; letter-spacing: .1em; text-transform: uppercase; color: #3bb7a8; }
.tc .note { margin: 7px 0 0; font-size: 12px; color: #8fa3c4; }
.tc input.name { width: 100%; box-sizing: border-box; margin: 0; padding: 6px 8px; font-size: 18px; color: inherit; background: #1d3760; border: 1px solid #3bb7a8; border-radius: 6px; }
.tc label { display: grid; grid-template-columns: 92px 1fr 74px; align-items: center; gap: 8px; min-height: 40px; }
.tc label b { text-align: right; font-weight: 400; color: #f2a03d; font-variant-numeric: tabular-nums; }
.tc label i { grid-column: 3; margin-top: -10px; text-align: right; font-style: normal; font-size: 11px; color: #8fa3c4; }
.tc input[type=range] { width: 100%; accent-color: #f2a03d; }
.tc-holder .row { display: flex; gap: 8px; justify-content: flex-end; }
.tc-holder .row button, .tc .reset { background: #10213c; border-color: #f2a03d; }
button.tc.small { min-height: 0; padding: 9px; border-radius: 10px; cursor: pointer; animation: none; }
.tc.small .top { font-size: 10.5px; letter-spacing: .14em; }
.tc.small .badge { padding: 1px 7px; }
.tc.small .pic { height: 88px; margin-top: 6px; border-radius: 6px 6px 34px 6px; }
.tc.small .name { font-size: 14px; margin-top: 7px; }
.tc.small .sub { font-size: 10.5px; letter-spacing: .08em; margin: 4px 0 0; }
```

- [ ] **Step 1: Write the page check** `tools/card-checks/card.js` for `tools/page-eval.sh`. It works the card through the DOM (`#card`) and `window.game`, and returns `{ ok, failed: [what] }`. It checks:
  - the card is open on its front: `.name` reads the engine's name, there are four `.bars dd` and four `.facts dd`, the image's `naturalWidth` is 720, and the front's own text has no count in it (the back may say "Pacific of 1926");
  - `.turn` shows the back, with four range inputs, and the front hidden; `.turn` again shows the front;
  - moving Power on the back (set `value`, dispatch `input`) changes `game.train.engine.powerKW`, leaves the front's `.bars dd` as they were, and shows the "have been changed" note;
  - naming the engine `<b>Ada & Co</b>` (set `value`, dispatch `change`) prints that text on the front, with no `b` element in `.name`;
  - naming it 28 `W`s leaves `scrollWidth <= clientWidth` on `.tc`;
  - every train and shed engine with the same `engine.id` has the new name and power;
  - last, whatever failed, it presses "As built", or the change stays in the browser profile the tools share.
- [ ] **Step 2: Run it.** `PORT=8126 tools/page-eval.sh 'scene=scene-thornfield&found=none&card=1' tools/card-checks/card.js`. Expected: `ok: false` (today's card has no `.turn`).
- [ ] **Step 3: Implement** the styles, `src/card.js` and the wiring.
- [ ] **Step 4: Run it again.** Expected: `{ "ok": true, "failed": [] }`. Then the followed engine without a card: `PORT=8126 tools/shot.sh card-stranger 'loco=train-cc0-transit-01&trains=1&card=1'`. Expected: no console error printed, and on the page a card named "Engine" with four bars, no number, no badge, no facts and plain rays.
- [ ] **Step 5: Stills, looked at,** each with `scene=scene-thornfield&found=none&trains=1` first and at both sizes:
  - `loco=train-loco-atomic&card=1`: badge "Atomic", "No. 11", the Queen whole over the rays with the picture's lower right corner cut round, name, "6-8-6 · Thornfield Main Line", four bars running teal to orange, the speed in both units on one line, four facts under an orange rule, no seal. All of it on the page without scrolling at 1280 by 720.
  - `loco=train-loco-atomic&card=back`: the name to edit, four sliders with their figures, "As built", where the figures come from, whose voice.
  - `loco=train-loco-prop&card=1`: the long wheels line wraps inside the card, a sliver of bar for 30 kW, the rail explorer line.
  - `loco=train-loco-atomic&card=1&view=console`: the card ends above the driver's desk and scrolls.
- [ ] **Step 6: Changelog and notes.** `src/changelog.js`: a new entry, `v: 9`, dated the day it is built, with the one line `Every engine has a collector's card: turn it over to tune the engine`. `docs/agents/urls.md` and the comment in `src/main.js`: `?card=back`. `known-gaps.md`: the card was seen in stills and worked by a script, not touched on a tablet or watched turning over; which fonts it shows depends on the machine; an engine changed while it shunts in the yard (the pilot) takes the change at the next start, as before.
- [ ] **Step 7: Run capped** the whole suite. Expected: PASS. **Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "The engine card in the World's Fair look, with the sliders on its back"`

### Task 7: The collection

**Files:**
- Create: `src/cards.js`, `tools/card-checks/collection.js`
- Modify: `index.html` (the button after Map; the panel; styles), `src/main.js` (actions, `setView`, Esc, the finding of an engine near line 806, `?cards=`, the URL comment), `src/changelog.js`, `docs/agents/urls.md`, `docs/agents/known-gaps.md`, `AGENTS.md` (Layout: `src/cards.js`)

**Interfaces:**
- Consumes: `cardFace`, `buildCard` (Task 6); `cardIds` (Task 3); `gotCards` (Task 2); `frontFor`, `voiceLineFor`, `runners`, `onChange` in `src/main.js` (Task 6).
- Produces, from `src/cards.js`: `buildCards(box, { ids, engineOf, frontFor, makeBig })` → `{ open, toggle(), show(id), back(), close(), refresh() }`.
  - `ids()` → pack ids in card order; `engineOf(id)` → the engine to show; `makeBig(onHide)` → a second `buildCard`, so the collection's card and the followed engine's are two.
  - `show(id)` opens the panel with that card large, or only the panel if `id` has no card. `back()` puts the large card away and returns whether one was up. `refresh()` draws the grid and the open card again.

Behaviour:
- `engineOf(id)` is the engine object of the first of `runners()` with that id, else `engineFor(id)`: a change from the collection reaches the train on the line at once.
- Markup, right after `#map`: `<div id="cards" class="panel" hidden>` with `<h3>Cards <button class="x" data-act="cards" aria-label="Close">✕</button></h3>`, `<div class="hand"></div>` and `<div class="big" hidden></div>`. The button in the top bar: `<button data-act="cards">Cards</button>`. No count anywhere, in text or in an attribute.
- Styles: `#cards` lies as `#map` does (`left: 12px; right: 12px; width: auto; top: 64px; bottom: 76px; max-height: none; display: flex; flex-direction: column; overflow: hidden`, and `display: none` when hidden), with `bottom: 208px` under `body[data-view=console]`. `.hand` is `flex: 1; min-height: 0; overflow-y: auto; touch-action: pan-y; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; align-content: start`. `.big` covers the panel (`position: absolute; inset: 0; display: grid; place-items: center; overflow-y: auto; background: #0b1218d9`, and `display: none` when hidden). A tap on `.big` outside its card puts the card away.
- One thing up at a time: `actions.cards` calls `ui.closeAll()`, `map.close()` and `card.hide()`, then toggles; `actions.card`, `map`, `camMenu`, `trainMenu`, `settings`, `keys` and `credits` call `cards.close()` first; so does `setView('scenery')`.
- Esc: the scenery view, the map, then `cards.back()`, then the collection, then `ui.closeAll()`, then the settings.
- When an engine is found while the collection is open, `cards.refresh()` after `markFound`. When the voices have loaded and the collection is open, `cards.refresh()` too.
- `?cards=1` opens the collection, `?cards=<pack id>` that card large in it.

- [ ] **Step 1: Write the page check** `tools/card-checks/collection.js`, returning `{ ok, failed }`. With `found=none` in the address it checks:
  - `[data-act=cards]` opens the panel with 11 `.hand .tc`, numbered `No. 1` to `No. 11` in order;
  - before any card is opened large, neither "Brass Halcyon" nor `train-loco-gyro` is anywhere in `#cards`' `innerHTML`, and its text has no `/\bof \d+|\d+ ?\/ ?\d+/`;
  - a click on Ashby Belle's opens it large; Power moved on its back changes both Ashby Belles in `game.trains`; "As built" puts them back;
  - Esc puts the large card away, and Esc again the collection (dispatch `keydown` with `code: 'Escape'` on `window`; `document.body` as the target);
  - with the collection open again, flying to the hidden engine (`game.trains.find(t => t.hidden)`: `game.rig.setMode('free')`, then copy its `lead.position` into `game.rig.free.pos` with 5 m added to `y`) and waiting one second gives a twelfth card, `No. 12`, Brass Halcyon, without opening the panel again.
- [ ] **Step 2: Run it.** `PORT=8126 tools/page-eval.sh 'scene=scene-thornfield&found=none' tools/card-checks/collection.js`. Expected: `ok: false` (no such button).
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run it again,** and `tools/card-checks/card.js` as in Task 6. Expected: both `ok: true`.
- [ ] **Step 5: Stills, looked at,** at both sizes and with `scene=scene-thornfield&found=none`:
  - `cards=1`: a grid of small cards in number order, each with its badge, picture, name and line, every name readable, no blank at the end, the last row cut by the scroll and not squashed; the Cards button beside Map; the top bar on one line at 1024 wide.
  - `cards=train-loco-soviet`: Red Marten's card large in the middle, the grid dimmed behind it.
  - `cards=1&view=console` (1280 by 720 only): the panel ends above the desk.
  - Once at `SIZE=800,1423` (a tablet held upright): the grid in columns under a top bar that may take two lines. If the bar covers the panel's heading, lower the panel at that width.
- [ ] **Step 6: Changelog and notes.** Put a second line in entry `v: 9`: `Cards: a new button shows the engines you have come upon`. `docs/agents/urls.md` and the comment in `src/main.js`: `?cards=`. `docs/agents/engines.md`, "Engines to be found": a found engine's card joins the collection. `known-gaps.md`: the scrolling of the grid by touch has not been tried on a tablet.
- [ ] **Step 7: Run capped** the whole suite. Expected: PASS. **Baseline.**
- [ ] **Step 8: Commit.** `git commit -m "A Cards button opens the collection: every engine the player has or has come upon"`

### Task 8: The improvement mark, a card only seen, and the last checks

**Files:**
- Modify: `src/card.js` (`cardFace`), `index.html` (styles), `docs/agents/engines.md`, `docs/agents/known-gaps.md`, `docs/agents/checking.md`
- Create: `tools/card-checks/marks.js`

**Interfaces:**
- Consumes: `seal` and `earned` in what `cardFront` gives (Task 3); `?seen=` and `?improve=` (Task 2); `cardFace` (Task 6); `?cards=` (Task 7).
- Produces: `.tc .seal` in the picture of either size of card, and `.tc .earned` on the large front. The mission has only to call `markSeen` and `setImprovement`, and to give an engine an `improvement` in the roster.

The seal reads `Can be` / `improved` on two lines, inside `.pic`. The earned line stands under the facts and prints `front.earned`.

```css
.tc .seal { position: absolute; right: 4px; bottom: 4px; width: 62px; height: 62px; box-sizing: border-box; border-radius: 50%; display: grid; place-items: center; text-align: center; background: #f2a03d; color: #10213c;
            font-weight: 800; font-size: 9.5px; line-height: 1.15; letter-spacing: .04em; text-transform: uppercase; box-shadow: 0 0 0 3px #10213c, 0 0 0 4.5px #f2a03d; }
.tc.small .seal { width: 50px; height: 50px; font-size: 7.5px; }
.tc .earned { margin: 8px 0 0; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: #f2a03d; }
```

`.pic` clips at its cut corner, so the seal must be a child of a wrapper round the picture that does not clip: `cardFace` gives `.pic` a parent `div.frame` (`position: relative`) and puts the seal there.

- [ ] **Step 1: Write the page check** `tools/card-checks/marks.js`, returning `{ ok, failed }`. It reads the address, checks the case it was opened with, and fails on an address it does not know:

| Query (after `scene=scene-thornfield&cards=train-loco-atomic`) | Expected |
|---|---|
| `&found=none` | no `.seal` anywhere in `#cards`; Burns reads `refined radium`; no `.earned` |
| `&improve=train-loco-atomic:can` | a `.seal` on the large card and on its small one, and no other; Burns reads `refined radium: none aboard`; the text round the seal is only `Can be improved` |
| `&improve=train-loco-atomic:done` | no `.seal`; Burns reads `refined radium`; `.earned` reads `Fuelled` |
| `&seen=train-loco-gyro` | Brass Halcyon's card is there, `No. 12`; `game.listed()` has no engine of that id |

- [ ] **Step 2: Run all four.** Expected: the second and third FAIL, the first and last pass.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run all four again.** Expected: `ok: true` each time.
- [ ] **Step 5: Stills, looked at,** at both sizes, with `scene=scene-thornfield`:
  - `improve=train-loco-atomic:can&cards=train-loco-atomic`: Radium Queen unfuelled, the round orange seal whole in the picture's cut corner, covering neither her name nor much of her, "refined radium: none aboard" on the card.
  - `improve=train-loco-atomic:can&cards=1`: one seal in the grid, its words readable.
  - `improve=train-loco-atomic:done&cards=train-loco-atomic`: "Fuelled", and no seal.
  - `seen=train-loco-gyro&cards=train-loco-gyro`: Brass Halcyon, No. 12, burns nothing, gives off nothing, "standard and narrow", no seal.
  - If the small seal's words cannot be read on the tablet still, make the small seal 56 px and its words 8.5 px, and look again.
- [ ] **Step 6: The whole thing.** Run capped: the whole suite. `npm run test:py`. `node tools/check-voices.mjs`. `tools/card-checks/card.js` and `collection.js` as before. `tools/shed-checks/call.js` as `docs/agents/checking.md` says, since `runners()` reads the shed's engines. Baseline. Expected: all pass. By hand in the page (or by script): Amnesia, then "Start new game", shows eleven cards.
- [ ] **Step 7: Notes.** `docs/agents/engines.md`: a section "Cards" of about fifteen lines: where the facts are and that rules read them through `engineFacts`; what `met` and `improve` are; how an engine is given an `improvement`; the numbering. `docs/agents/checking.md`: the three scripts and their queries. `known-gaps.md`: no engine carries the seal and nothing marks one seen until the first mission; the type "Air" has no engine yet.
- [ ] **Step 8: Commit.** `git commit -m "Cards: the seal of an engine that can be improved, what it has earned, and an engine only seen"`
