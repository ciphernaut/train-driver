# Steam Voices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A CC0 catalogue of measured voices of real steam engines (`voices/`), a tool that drafts entries from recordings, a synth that plays them for our engines, and an offline comparison of our output with the reference.

**Architecture:** All decisions about a voice (validation, matching an engine to an entry, scaling, and what bursts and tones to play) live in one pure module, `src/voices.js`, shared by the game, the check tool and Node tests. `src/sound.js` only plays what that module plans. A Python tool measures audio; the same tool measures our own offline render, so the two are compared in the same units.

**Tech Stack:** Plain ES modules (no build step), Web Audio (`OfflineAudioContext` for renders), `node --test`, Python through `uv` with PEP 723 inline metadata (numpy, scipy, soundfile, matplotlib), headless Chrome.

**Spec:** `docs/superpowers/specs/2026-12-24-steam-voices-design.md`. Read it first; this plan argues from it.

## Global Constraints

- Work in a git worktree on a branch `voices` (another agent is editing `src/main.js`, `src/train.js` and others in the main checkout). Run the worktree's own server: `node serve.mjs 8124`. Keep edits to `src/main.js` to the few lines named here.
- Commit locally after each task. Never push, deploy or publish.
- Python through `uv` only. Never the system temp directory: use `scratch/` (pytest with `--basetemp=scratch/pytest`).
- Recordings are never committed. They live under `scratch/research/sounds/<source>-<id>/`, one directory each, with a `source.json`. Run Python that reads them with `-I` semantics (no code beside the data; scripts stay in `tools/`).
- An entry holds at most **60 numbers** in its `exhaust`, `whistle` and `hiss` parts together, and no array longer than **12**. No spectrograms, sampled envelopes or learned weights in `voices/`.
- Every part of an entry has a `measured` block naming a key in `recordings`; every recording has site, url, title, author, licence, retrieved, file.
- Measurable recordings: any Creative Commons licence (including NC and ND) and public domain: yes. Terms that forbid this use (personal-use-only, e.g. BBC RemArc; "no analysis"): no. All rights reserved: only with the owner's permission, recorded as `permission` in the recording's provenance.
- Class facts are looked up and the source noted; never guessed. Estimates say so.
- Engines with no voice must sound as they do today.
- `tools/` stays 403 to other machines; `voices/` is served to everyone.
- No secrets are needed. Do not read or print `.env`.

## Review Focus

1. `voices/index.json` missing, an entry 404, or malformed JSON: the game still starts and every engine has today's voice (Task 1, `loadVoices` tests).
2. An entry with a part missing, or with no `facts`: matching does not throw; an entry without facts is never matched by facts, only when pinned (Task 2 tests).
3. A train whose `engine` is null, or a pack not in the roster (no `facts`): generic voice, four beats, one unit (Task 2 and Task 4 tests).
4. A recording that is stereo, 48 kHz, an MP3, very short or silent: the tool says "no steady beat found" (or the like) and exits 1, with no traceback and no numbers (Task 3 tests).
5. An entry over the 60-number or 12-item limit: `check-voices` fails and the game refuses to load that entry (Task 1 tests).

---

## File Structure

| File | Responsibility |
|---|---|
| `src/voices.js` (new) | Pure: entry validation, loading, rhythm from facts, matching, scaling, and the plans the synth plays. No three.js, no DOM. |
| `voices/README.md`, `voices/LICENSE`, `voices/index.json`, `voices/<id>.json` (new) | The catalogue. |
| `src/roster.js` | Adds `kinId` and `facts` to each engine; optional `voice` pin. |
| `src/sound.js` | Plays the plans; accepts an injected audio context and a solo part. |
| `src/card.js`, `index.html` | The "Voice:" line on the engine card. |
| `src/main.js` | Loads the catalogue, hands it to the sound and the card. |
| `tools/check-voices.mjs` (new) | Format checks and the match table. |
| `tools/measure_voice.py` (new) | Measures a recording or our render; drafts an entry part; compares. (Underscore so tests can import it; the spec calls it `measure-voice.py`.) |
| `tools/voice-test.html`, `tools/voice-render.sh` (new) | Render one engine's one part offline to a WAV in `scratch/voices/`. |
| `tests/voices.test.mjs`, `tests/fixtures/voices/` (new) | Node tests and fixture entries. |
| `tools/tests/test_measure_voice.py` (new) | Python tests on synthesised signals. |

### The entry format (pinned here; the spec left names to the builder)

```json
{
  "schemaVersion": "1.0.0",
  "id": "gwr-2251-3205", "classId": "gwr-2251", "class": "GWR 2251 class", "engine": "No. 3205",
  "facts": { "arrangement": "0-6-0", "cylinders": 2, "layout": "inside", "driverMm": 1575, "gaugeMm": 1435, "units": 1 },
  "factsSource": "where and when the facts were looked up",
  "exhaust": {
    "bands": [{ "hz": 480, "q": 1.2, "level": 1 }],
    "attackS": 0.006, "decayS": 0.09, "atBeatsPerS": 5.2, "unevenness": 0.15,
    "measured": { "recording": "freesound-248098", "fromS": 4.0, "toS": 12.5, "notes": "" }
  },
  "whistle": {
    "partials": [{ "hz": 612, "level": 1 }], "openS": 0.12, "riseCents": 90, "breathLevel": 0.2,
    "measured": { "recording": "freesound-248098", "fromS": 0.5, "toS": 2.1 }
  },
  "hiss": { "lowHz": 3000, "highHz": 9000, "measured": { "recording": "freesound-248098", "fromS": 20, "toS": 24 } },
  "recordings": {
    "freesound-248098": { "site": "Freesound", "url": "", "title": "", "author": "", "licence": "", "retrieved": "2026-12-25", "file": "preview mp3" }
  },
  "measuredBy": "", "tool": "tools/measure_voice.py 1", "checked": "spectrogram, <who>, <date>; not yet heard"
}
```

The numbers above are placeholders showing shape only. Meanings:

- `facts.cylinders` is per engine unit; `units` is 2 for a Garratt. `facts` may be absent (unidentified engine).
- `bands`: 1 to 4, `level` relative to the strongest (which is 1). `decayS` is the time a beat takes to fall 20 dB from its peak, measured at `atBeatsPerS` beats a second.
- `unevenness`: mean peak level of the strongest beat position in the wheel turn, over the mean of the other positions, minus 1.
- `partials`: 1 to 8, absolute Hz, `level` relative to the strongest. `openS`: 10% to 90% of the whistle's level. `riseCents`: how far below its steady pitch the strongest partial starts. `breathLevel`: RMS of what is left after the partials are notched out, over the total RMS.
- `hiss` has no level (a recording's absolute level means nothing); the spec's `level` is dropped.
- `exhaust`, `whistle`, `hiss` are each optional; at least one must be present.

---

### Task 1: The catalogue format, its checks, and loading

**Files:**
- Create: `src/voices.js`, `voices/README.md`, `voices/LICENSE`, `voices/index.json`, `tools/check-voices.mjs`, `tests/voices.test.mjs`, `tests/fixtures/voices/{index.json,test-two-cyl.json,test-whistle-only.json,test-too-big.json}`
- Modify: `package.json` (`"test": "node --test tests/"`)

**Interfaces:**
- Produces, from `src/voices.js`:
  - `LIMITS = { numbers: 60, array: 12 }`
  - `countNumbers(value): number` — every numeric value at any depth.
  - `validateEntry(entry): string[]` — human-readable problems, `[]` when valid.
  - `loadVoices(base = 'voices/', fetchFn = fetch): Promise<object[]>` — reads `<base>index.json` (`{ "entries": ["<id>", ...] }`) then each `<base><id>.json`; **never rejects**; skips and `console.warn`s anything missing, malformed or invalid.

- [ ] **Step 1: Write fixtures.** `test-two-cyl.json`: a full valid entry, `classId: "test-two"`, facts `{ arrangement: "0-6-0", cylinders: 2, layout: "inside", driverMm: 1575, gaugeMm: 1435, units: 1 }`, exhaust bands `[{hz:500,q:1.2,level:1},{hz:2000,q:0.8,level:0.4}]`, `attackS 0.006`, `decayS 0.08`, `atBeatsPerS 5`, `unevenness 0.2`, whistle partials `[{hz:600,level:1},{hz:756,level:0.7},{hz:900,level:0.5}]`, `openS 0.1`, `riseCents 80`, `breathLevel 0.2`, hiss `3000`–`9000`. `test-whistle-only.json`: no `facts`, whistle only. `test-too-big.json`: valid except 13 whistle partials.

- [ ] **Step 2: Write the failing tests** in `tests/voices.test.mjs` (`node:test`, `node:assert/strict`, fixtures read with `readFileSync`):

```js
test('a full entry is valid', () => assert.deepEqual(validateEntry(twoCyl), []));
test('a whistle-only entry with no facts is valid', () => assert.deepEqual(validateEntry(whistleOnly), []));
test('an array over 12 is refused', () => assert.match(validateEntry(tooBig).join('\n'), /12/));
test('over 60 numbers is refused', () => { /* clone twoCyl, pad parts with extra numeric fields to 61 */ assert.match(validateEntry(e).join('\n'), /60/); });
test('a part with no provenance is refused', () => { const e = structuredClone(twoCyl); delete e.exhaust.measured; assert.match(validateEntry(e).join('\n'), /exhaust.*measured/); });
test('a measured block naming an unknown recording is refused', ...);
test('a recording missing its licence is refused', ...);
test('an entry with no parts is refused', ...);
test('loadVoices skips what is missing, malformed or invalid and never rejects', async () => {
  const files = { 'v/index.json': '{"entries":["a","gone","bad","big"]}', 'v/a.json': JSON.stringify(twoCyl), 'v/bad.json': '{oops', 'v/big.json': JSON.stringify(tooBig) };
  const fetchFn = async url => files[url] === undefined ? { ok: false, status: 404 } : { ok: true, json: async () => JSON.parse(files[url]) };
  assert.deepEqual((await loadVoices('v/', fetchFn)).map(e => e.id), [twoCyl.id]);
});
test('loadVoices with no index gives an empty catalogue', async () => assert.deepEqual(await loadVoices('v/', async () => ({ ok: false, status: 404 })), []));
```

- [ ] **Step 3: Run** `npm test`. Expected: FAIL, `src/voices.js` not found.

- [ ] **Step 4: Implement** `countNumbers`, `validateEntry`, `loadVoices` in `src/voices.js`. `validateEntry` checks: `schemaVersion`, `id`, `classId` strings; at least one part; per part the required numeric fields listed under "The entry format" are finite and positive where a frequency or time; bands 1–4, partials 1–8; strongest level is 1; `measured.recording` is a key of `recordings`; each recording has non-empty `site`, `url`, `title`, `author`, `licence`, `retrieved`, `file`; `facts`, if present, has `cylinders`, `layout`, `driverMm`, `gaugeMm`, `units`; `countNumbers` over the three parts ≤ 60; no array anywhere > 12.

- [ ] **Step 5: Run** `npm test`. Expected: PASS.

- [ ] **Step 6: Write** `tools/check-voices.mjs`: reads `voices/index.json` and every `voices/*.json` from disk; fails (exit 1) if the index and the folder disagree, if an entry's file name is not `<id>.json`, or `validateEntry` reports anything; prints each problem. (The match table is added in Task 2.) Create `voices/index.json` as `{ "entries": [] }`.

- [ ] **Step 7: Write** `voices/LICENSE` (the CC0 1.0 Universal legal code, fetched from `https://creativecommons.org/publicdomain/zero/1.0/legalcode.txt`) and `voices/README.md`: what the catalogue is and why (the spec's Intent, in plain words), the format with every field's meaning and units (from "The entry format" above), the 60-number and 12-item rule and its reason, which recordings may be measured, and how to add an entry (measure, check against the spectrogram, add to `index.json`, run `node tools/check-voices.mjs`).

- [ ] **Step 8: Run** `node tools/check-voices.mjs`. Expected: exit 0, "0 entries".

- [ ] **Step 9: Commit** `Voices: catalogue format, checks and loader`.

---

### Task 2: Facts on the roster, and matching an engine to a voice

**Files:**
- Modify: `src/roster.js`, `src/voices.js`, `tools/check-voices.mjs`, `tests/voices.test.mjs`

**Interfaces:**
- Consumes: Task 1's entries.
- Produces:
  - Roster engines gain `kinId: string` (a slug for the real class, e.g. `'drg-01'`, `'lms-garratt'`, `'milwaukee-a'`, `'hunslet-austerity'`), `facts: { arrangement, cylinders, layout, driverMm, gaugeMm, units }`, and optionally `voice: '<entry id>'`. `PLAIN` and engines with "no one class" get no `kinId`; `PLAIN` gets no `facts`. `engineFor()` already spreads these through.
  - `hash(s): number` in 0..1 (move the one in `src/sound.js` here unchanged; `sound.js` imports it in Task 4).
  - `rhythmFor(facts): { beatsPerTurn, units }` — `beatsPerTurn` is 6 when `cylinders === 3`, else 4; `units` is `facts.units || 1`; `{ beatsPerTurn: 4, units: 1 }` when `facts` is missing.
  - `matchPart(engine, entries, part): { how, entry, scale, why }` — `part` is `'exhaust' | 'whistle' | 'hiss'`; `how` is `'own' | 'pinned' | 'nearest' | 'generic'`; `entry` is null when generic.
  - `voiceFor(engine, entries): Voice` where
    `Voice = { id, rhythm, exhaust, whistle, hiss, from: { exhaust, whistle, hiss } }`; each part is null (generic) or the entry's part with **scaling already applied** and `measured` removed; each `from.<part>` is the `matchPart` result. `engine` may be null.
  - `voiceLine(voice): string` for the engine card.

- [ ] **Step 1: Look up the facts.** For each roster engine, read the Wikipedia article named in its `kin` for number and position of cylinders and driving-wheel diameter. Record them in `facts`, and extend the existing "Published:" comment with what was read and the date. The crane and anything not published are estimates and say so. A Garratt is `cylinders: 2, units: 2`.

- [ ] **Step 2: Write the failing tests.** Engines are test objects, not the roster:

```js
const saddle = { id: 'e-saddle', kinId: 'none-yet', facts: { cylinders: 2, layout: 'inside', driverMm: 1300, gaugeMm: 1435, units: 1 } };
const express = { id: 'e-express', kinId: 'none-yet', facts: { cylinders: 2, layout: 'outside', driverMm: 2300, gaugeMm: 1435, units: 1 } };

test('rhythm', () => {
  assert.deepEqual(rhythmFor({ cylinders: 2, units: 1 }), { beatsPerTurn: 4, units: 1 });
  assert.deepEqual(rhythmFor({ cylinders: 3, units: 1 }), { beatsPerTurn: 6, units: 1 });
  assert.deepEqual(rhythmFor({ cylinders: 2, units: 2 }), { beatsPerTurn: 4, units: 2 });
  assert.deepEqual(rhythmFor(undefined), { beatsPerTurn: 4, units: 1 });
});
test('own class wins and is not scaled', () => {
  const m = matchPart({ ...saddle, kinId: 'test-two' }, [twoCyl], 'exhaust');
  assert.equal(m.how, 'own'); assert.equal(m.scale, 1);
});
test('nearest is scaled by driving-wheel size', () => {
  const v = voiceFor(saddle, [twoCyl]);                 // 1575 / 1300
  assert.equal(v.from.exhaust.how, 'nearest');
  assert.ok(Math.abs(v.exhaust.bands[0].hz - 500 * 1575 / 1300) < 0.5);
  assert.equal(v.exhaust.measured, undefined);
});
test('too unlike keeps the generic voice', () => {       // 2300 / 1575 = 1.46 > 1.4
  const v = voiceFor(express, [twoCyl]);
  assert.equal(v.exhaust, null); assert.equal(v.from.exhaust.how, 'generic'); assert.match(v.from.exhaust.why, /1575/);
});
test('same cylinders beats nearer wheels', () => { /* a 3-cylinder entry at 1300 mm and twoCyl at 1575: saddle takes twoCyl */ });
test('a borrowed whistle is shifted per engine, within 3%', () => {
  const a = voiceFor(saddle, [twoCyl]).whistle.partials[0].hz, b = voiceFor({ ...saddle, id: 'e-other' }, [twoCyl]).whistle.partials[0].hz;
  assert.notEqual(a, b); for (const hz of [a, b]) assert.ok(Math.abs(hz / 600 - 1) <= 0.03);
});
test('an entry with no facts is never matched by facts', () => assert.equal(voiceFor(saddle, [whistleOnly]).whistle, null));
test('a pinned voice is used whatever its facts', () => assert.equal(voiceFor({ ...saddle, voice: whistleOnly.id }, [whistleOnly]).from.whistle.how, 'pinned'));
test('parts match independently', () => { /* twoCyl with its whistle deleted + whistleOnly pinned: exhaust nearest, whistle pinned */ });
test('no engine, no facts, no catalogue: generic and four beats', () => {
  for (const v of [voiceFor(null, [twoCyl]), voiceFor({ id: 'x' }, [twoCyl]), voiceFor(saddle, [])]) {
    assert.deepEqual(v.rhythm, { beatsPerTurn: 4, units: 1 }); assert.equal(v.exhaust, null); assert.equal(v.whistle, null); assert.equal(v.hiss, null);
  }
});
test('the card line', () => {
  assert.equal(voiceLine(voiceFor(saddle, [])), 'Voice: generic, nothing measured yet');
  assert.match(voiceLine(voiceFor(saddle, [twoCyl])), /^Voice: .*nearest.*1575 mm against 1300 mm/);
});
```

- [ ] **Step 3: Run** `npm test`. Expected: the new tests FAIL.

- [ ] **Step 4: Implement** in `src/voices.js`. `matchPart`, in order:
  1. `engine.voice` names an entry that has the part: `pinned`; `scale` as for nearest if both have `driverMm`, else 1.
  2. An entry with `classId === engine.kinId` that has the part: `own`, scale 1.
  3. Engine has no `facts`: `generic`.
  4. Among entries with the part and with `facts`, the lowest score, where
     `score = (cylinders differ ? 10 : 0) + 4 * |ln(entry.driverMm / engine.driverMm)| + (layout differs ? 0.5 : 0) + (gauge differs ? 0.5 : 0)`.
     If `max(d1, d2) / min(d1, d2) > 1.4`: `generic`, with `why` naming the entry and both diameters. Otherwise `nearest`.

  Scaling in `voiceFor`: exhaust band `hz` × `entry.facts.driverMm / engine.facts.driverMm` (not for `own`); whistle partial `hz` × `1 + (hash(engine.id) - 0.5) * 0.06` (not for `own`); hiss unscaled. `why` reads like "two cylinders, drivers 1575 mm against 1300 mm". `voiceLine`: `'Voice: generic, nothing measured yet'` when all three are generic; otherwise `'Voice: '` followed by, for each distinct source, the parts it gives, the entry's `class` and `engine`, and `own class` or `nearest, scaled: <why>` or `pinned`, with generic parts named last.

- [ ] **Step 5: Run** `npm test`. Expected: PASS.

- [ ] **Step 6: Add the match table** to `tools/check-voices.mjs`: for every `ROSTER` engine and each part, print engine name, part, `how`, the entry id and `why`. Run it. Expected with an empty catalogue: every line `generic`, exit 0.

- [ ] **Step 7: Commit** `Voices: class facts on the roster, matching by facts`.

---

### Task 3: The measuring tool

**Files:**
- Create: `tools/measure_voice.py`, `tools/tests/test_measure_voice.py`

**Interfaces:**
- Produces (Python, importable):
  - `load(path) -> tuple[np.ndarray, int]` — mono float32 and sample rate; stereo is averaged.
  - `measure_exhaust(x, sr, cylinders=2) -> dict` with `beatsPerS, bands, attackS, decayS, atBeatsPerS, unevenness`
  - `measure_whistle(x, sr) -> dict` with `partials, openS, riseCents, breathLevel`
  - `measure_hiss(x, sr) -> dict` with `lowHz, highHz`
  - `NoSignal(Exception)` raised by all three when there is nothing to measure.
  - `draft_part(part, measured, source, from_s, to_s) -> dict` — `{ part: {..., "measured": {...}}, "recordings": { key: source } }`, key `<site lower-case>-<id>`.
  - CLI: `uv run tools/measure_voice.py <audio> --part exhaust|whistle|hiss [--from S] [--to S] [--cylinders N] [--source source.json] [--out draft.json] [--spectrogram out.png]`. Prints a report that says, for each number, how it was got. Exit 1 with one plain line on `NoSignal`.
- `source.json` beside a recording: `{ "site", "id", "url", "title", "author", "licence", "retrieved", "file" }` (+ `"permission"` when needed).
- Rounding in output: Hz to 1, seconds to 3 places, levels and Q to 2.

- [ ] **Step 1: Write the failing tests.** Signals are made with numpy from a fixed seed, at the stated sample rate; no files except where noted.

```python
def chuffs(sr=44100, rate=5.0, bands=((400, 1.0), (1800, 0.4)), decay20=0.08, secs=6, uneven=0.2): ...
    # band-passed noise bursts every 1/rate s, exponential fall of 20 dB in decay20 s,
    # every 4th beat (1 + uneven) louder, plus pink noise 30 dB below the beats
def chime(sr=44100, partials=((440, 1.0), (554, 0.7), (659, 0.5)), open_s=0.12, rise_cents=80, secs=2.0, breath=0.15): ...

def test_exhaust_is_recovered():
    m = measure_exhaust(chuffs(), 44100, cylinders=2)
    assert abs(m["beatsPerS"] / 5.0 - 1) < 0.03
    assert abs(m["bands"][0]["hz"] / 400 - 1) < 0.10 and m["bands"][0]["level"] == 1
    assert any(abs(b["hz"] / 1800 - 1) < 0.10 for b in m["bands"][1:])
    assert abs(m["decayS"] / 0.08 - 1) < 0.25 and m["atBeatsPerS"] == m["beatsPerS"]
    assert abs(m["unevenness"] - 0.2) < 0.08
    assert len(m["bands"]) <= 4
def test_whistle_is_recovered():
    m = measure_whistle(chime(), 44100)
    for got, want in zip(m["partials"][:3], (440, 554, 659)): assert abs(got["hz"] / want - 1) < 0.005
    assert abs(m["openS"] - 0.12) < 0.03 and abs(m["riseCents"] - 80) < 25 and len(m["partials"]) <= 8
def test_hiss_band():  # white noise band-passed 3-9 kHz
    m = measure_hiss(...); assert abs(m["lowHz"] / 3000 - 1) < 0.15 and abs(m["highHz"] / 9000 - 1) < 0.15
def test_48k_gives_the_same_answer(): ...          # chuffs(sr=48000): beatsPerS within 3%
def test_silence_and_too_short_say_so():
    for x in (np.zeros(44100 * 3, np.float32), chuffs(secs=0.3)):
        with pytest.raises(NoSignal): measure_exhaust(x, 44100)
    with pytest.raises(NoSignal): measure_whistle(np.zeros(44100, np.float32), 44100)
def test_stereo_file_and_cli(tmp_path):            # write a stereo WAV of chuffs, run the CLI with --source and --out
    # exit 0; the draft has exhaust.measured.recording == "freesound-1", fromS/toS, and recordings["freesound-1"]["licence"]
def test_cli_on_silence_exits_1_without_traceback(tmp_path): ...   # stderr has no "Traceback"
def test_draft_stays_small():                      # numbers in draft_part(...) for each part, summed, <= 60
```

- [ ] **Step 2: Run** `uv run --with pytest --with numpy --with scipy --with soundfile --with matplotlib pytest tools/tests -q --basetemp=scratch/pytest`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement** `tools/measure_voice.py` with a PEP 723 header naming numpy, scipy, soundfile, matplotlib. Methods, so the report can describe them:
  - *Beats:* RMS envelope (5 ms hop) of the signal band-passed 250–5000 Hz; period from the envelope's autocorrelation; peaks with `scipy.signal.find_peaks` at least 0.6 period apart; `beatsPerS` from the median interval. Fewer than 8 beats, or peaks under 6 dB above the envelope's median: `NoSignal`.
  - *Bands:* mean power spectrum of the windows from each beat's peak to its 20 dB point, minus the mean spectrum between beats, smoothed to a third of an octave; up to 4 peaks within 20 dB of the strongest; `q` = centre over −3 dB width.
  - *Attack, decay:* medians over beats of the 10%–90% rise time and the time to fall 20 dB (fitted line on the dB envelope).
  - *Unevenness:* peaks folded by position modulo `2 * cylinders` (4 for two cylinders, 6 for three), as defined in "The entry format".
  - *Whistle:* averaged spectrum of the middle 60%; up to 8 peaks above 150 Hz within 30 dB of the strongest, refined by parabolic interpolation; `riseCents` from the strongest partial's frequency in the first 50 ms against its steady value; `breathLevel` after notching the partials.
  - *Hiss:* −6 dB edges of the third-octave-smoothed spectrum about its peak.
  - `--spectrogram` saves a PNG (log frequency, 0–12 kHz) with the measured bands or partials drawn as lines and beat times as ticks.

- [ ] **Step 4: Run** the tests. Expected: PASS.

- [ ] **Step 5: Commit** `Voices: measuring tool for exhaust, whistle and hiss`.

---

### Task 4: The synth plays a voice

**Files:**
- Modify: `src/voices.js`, `src/sound.js`, `src/main.js`, `tests/voices.test.mjs`

**Interfaces:**
- Consumes: `voiceFor`, `hash`, `loadVoices` (Tasks 1–2).
- Produces, pure, in `src/voices.js`:
  - `exhaustBursts(voice, { rate, working, beat, big, kind }): Burst[]` where `Burst = { freq, q, gain, attack, decay?, tau? }` (the arguments `_burst` takes).
  - `whistlePlan(voice, { big, kind }): { partials: [{ hz, level }], openS, riseCents, breath: { hz, level } }`
  - `hissPlan(voice): { type, freq, q }`
- Produces, in `src/sound.js`:
  - `new Sound({ ctx = null, solo = null } = {})` — `ctx` is an injected (offline) audio context; `solo` is `'exhaust' | 'whistle' | 'hiss' | null`.
  - `setCatalogue(entries)` — the loaded entries; clears each train's chosen voice.
  - `_burst` accepts `tau`: when given, the fall is `setTargetAtTime(0, t + attack, tau)` and the source stops at `t + attack + 7 * tau`.

- [ ] **Step 1: Write the failing tests.**

```js
test('generic exhaust is exactly today\'s', () => {
  const b = exhaustBursts(voiceFor(null, []), { rate: 5, working: 1, beat: 1, big: 0, kind: 0 });
  assert.equal(b.length, 2);
  assert.deepEqual([b[0].freq, b[0].q, b[0].gain, b[0].attack, b[0].decay], [520, 0.9, 2.2, 0.006, 0.09]);
  assert.deepEqual([b[1].freq, b[1].q, b[1].gain, b[1].decay], [2340, 0.5, 0.55, 0.06]);
});
test('a measured exhaust plays its bands', () => {
  const own = voiceFor({ id: 'e', kinId: 'test-two', facts: twoCyl.facts }, [twoCyl]);
  const b = exhaustBursts(own, { rate: 5, working: 1, beat: 1, big: 0, kind: 0 });
  assert.deepEqual(b.map(x => x.freq), [500, 2000]);
  assert.ok(Math.abs(b[0].tau - 0.08 / Math.LN10) < 1e-9);            // 20 dB in decayS at the measured rate
  assert.ok(Math.abs(b[1].gain / b[0].gain - 0.4) < 1e-9); assert.equal(b[0].attack, 0.006);
});
test('decay shortens as the beats come faster, within 0.03 to 0.4 s', () => { /* rate 10: tau = 0.04 / LN10; rate 0.5: 0.4 / LN10 */ });
test('one beat a turn is stronger by the unevenness', () => { /* beat 0 gain / beat 1 gain === 1.2; beat 4 likewise */ });
test('generic whistle is today\'s chord', () => { /* big 0, kind 0.5: partials at 370 x [1, 1.26, 1.5, 2.52] */ });
test('a measured whistle plays its partials', () => { /* own: 600, 756, 900; openS 0.1; riseCents 80; breath.level 0.2 */ });
test('hiss', () => { assert.deepEqual(hissPlan(voiceFor(null, [])), { type: 'highpass', freq: 5200, q: 0.6 });
  /* own: bandpass, freq sqrt(3000 * 9000), q = freq / 6000 */ });
```

  Before writing the generic expectations, read the current `update()` and `whistle()` in `src/sound.js` (another agent may have changed them since this plan was written) and correct the expected numbers to whatever they play today: the generic branch must reproduce it exactly.

- [ ] **Step 2: Run** `npm test`. Expected: the new tests FAIL.

- [ ] **Step 3: Implement the three plans** in `src/voices.js`. Generic branches are the expressions now in `sound.js`, moved unchanged. Measured exhaust, per band: `freq = hz`, `q`, `gain = 2.2 * working * level * (beat % beatsPerTurn === 0 ? 1 + unevenness : 1)`, `attack = attackS`, `tau = clamp(decayS * atBeatsPerS / rate, 0.03, 0.4) / Math.LN10`. Measured whistle: the entry's partials; breath at three times the lowest partial with level `breathLevel`.

- [ ] **Step 4: Run** `npm test`. Expected: PASS.

- [ ] **Step 5: Change `src/sound.js`** to play the plans:
  - Constructor options as above. With an injected `ctx`: `start()` builds the graph on it, leaves out the compressor, and `update()` does not require `ctx.state === 'running'`.
  - `_voice(train)` chooses `v.voice = voiceFor(train.engine ?? null, this.catalogue ?? [])` and builds the hiss stream from `hissPlan`.
  - Exhaust: one beat stream per `v.voice.rhythm.units`. Unit `k` takes the `k`-th distinct wheel among `u.rods` (falling back to the first, then to `u.wheels[0]`), and its angle is `wheel.angle * (1 + 0.012 * k) + 0.9 * k`, so a Garratt's two units drift in and out of step. Beats at every `2π / beatsPerTurn` of that angle, each playing `exhaustBursts(...)`.
  - `whistle()` plays `whistlePlan(...)`: gain opens over `openS`; each partial starts `riseCents` flat and reaches pitch in `openS`.
  - `solo`: when set, `update()` sounds only that part (no ambient, rumble, joints, brakes, crash or automatic whistle), with distance gain 1, pan 0 and Doppler fixed at 1.
  - Import `hash` from `voices.js`; delete the local copy.

- [ ] **Step 6: Wire `src/main.js`:** after `sound` is made, `const voices = await loadVoices(); sound.setCatalogue(voices);` (and keep `voices` for Task 6).

- [ ] **Step 7: Check in the browser.** With `node serve.mjs 8124` running in the worktree, load `http://127.0.0.1:8124/?trains=1&drive=0.6` in headless Chrome as `tools/shot.sh` does (make `shot.sh` take the port from `PORT`, default 8123). Expected: no console errors in the log, the train moving, and `voices/index.json` fetched with status 200. This is not a listening test; say so.

- [ ] **Step 8: Commit** `Sound: engines play a voice from the catalogue; rhythm from their own cylinders`.

---

### Task 5: Rendering our voice offline, and comparing

**Files:**
- Create: `tools/voice-test.html`, `tools/voice-render.sh`
- Modify: `tools/measure_voice.py`, `tools/tests/test_measure_voice.py`

**Interfaces:**
- Consumes: `new Sound({ ctx, solo })`, `setCatalogue`, `loadVoices`, `engineFor`, the measuring functions.
- Produces:
  - `tools/voice-render.sh <engine pack id> <exhaust|whistle|hiss> [speed m/s=8] [throttle=0.7] [secs=6]` — env `PORT` (default 8123), `VOICES` (default `voices/`), `PIN` (an entry id to pin for this render; the page sets `engine.voice` from its `pin` query). Writes `scratch/voices/<engine>-<part>.wav` (mono, 44.1 kHz) and `.json` (the `from` of the voice used, its exhaust and whistle scale factors, speed, expected beats a second) and prints the JSON.
  - `measure_voice.py <our.wav> --part P --compare <entry.json> [--scale F]` — measures ours and prints, per number, the entry's value (band and partial Hz multiplied by `--scale`), ours and the difference (percent, or cents for pitch). Reports only: exit 0 whatever the differences.
  - `compare(part, entry_part, ours) -> list[dict]` with `name, want, got, diff, unit`.

- [ ] **Step 1: Write the failing test** for `compare`: an entry part with band 400 Hz and ours measured at 440 Hz gives a row `{"name": "bands[0].hz", "want": 400, "got": 440, "diff": 10.0, "unit": "%"}`; a whistle partial 440 against 446 gives a difference in cents within 0.5 of `1200 * log2(446 / 440)`; a band missing from ours gives a row with `got` `None`.

- [ ] **Step 2: Run** the Python tests. Expected: FAIL. **Implement** `compare` and the `--compare` flag. **Run.** Expected: PASS.

- [ ] **Step 3: Write `tools/voice-test.html`.** Query: `engine`, `part`, `speed`, `throttle`, `secs`, `voices`, `pin`, `out`. It makes an `OfflineAudioContext(1, secs * 44100, 44100)`, a `Sound({ ctx, solo: part })` with the loaded catalogue, and a stand-in train: `{ name, engine: engineFor(id), lead: { position: new THREE.Vector3(), userData: { length: 12, exhausts: [{ type: 'steam' }], wheels, rods } }, speed, throttle, s, brake: 0, dwell: 0, auto: false, derailed: null, overdrive: false, home: null }` with one wheel per engine unit of radius `facts.driverMm / 2000` (0.7 m with no facts), each named by a rod (`rods: wheels.map(wheel => ({ wheel }))`). Before `startRendering()`, schedule `ctx.suspend(k / 60)` for every frame; in each, advance `s` and the wheel angles by `speed / 60`, call `sound.update(1 / 60, [train], camera)` and `ctx.resume()`. For `part=whistle`, call `sound.whistle(train, secs - 1)` at 0.3 s. `hiss` renders with speed 0. Encode the result as a 16-bit WAV, `PUT` it to `out`, then `PUT` the JSON summary to `out` with `.json` in place of `.wav`.

- [ ] **Step 4: Write `tools/voice-render.sh`,** modelled on `tools/shot.sh`: starts headless Chrome on the page, waits up to 60 s for the `.json`, kills Chrome, prints the JSON, exits 1 with `NO RENDER` if it never appears.

- [ ] **Step 5: End-to-end check with the fixture voice.** Pin it for this run only:

```
PORT=8124 VOICES=tests/fixtures/voices/ PIN=test-two-cyl tools/voice-render.sh train-loco-saddle exhaust 8 0.7 6
uv run tools/measure_voice.py scratch/voices/train-loco-saddle-exhaust.wav --part exhaust --compare tests/fixtures/voices/test-two-cyl.json --scale <1575 / the saddle's driverMm>
```

  Expected: beats a second within 3% of the JSON's expected figure; both bands found within 10% of the scaled entry; `decayS` within 30% of `0.08 * 5 / beatsPerS`. Then the same for `whistle` (partials within 0.5% after allowing for the per-engine shift printed in the JSON) and `hiss` (edges within 20%). If a figure is outside these, the synth or the measurement is wrong: find out which before going on (superpowers:systematic-debugging). Record the three tables in the commit message.

- [ ] **Step 6: Commit** `Voices: offline render of an engine's voice, and comparison with an entry`.

---

### Task 6: The engine card says whose voice it is

**Files:**
- Modify: `src/card.js`, `src/main.js`, `index.html`

**Interfaces:**
- Consumes: `voiceFor`, `voiceLine`, the `voices` array from Task 4.
- Produces: `buildCard(onChange, voiceLineFor)` where `voiceLineFor(engine): string`; the card shows it in `<div class="voice">` under `.kin`, styled as `.kin` is.

- [ ] **Step 1: Implement.** `card.js` paints `voiceLineFor(engine)` in `paint()` (empty when no function is given). `main.js` passes `e => voiceLine(voiceFor(e, voices))`. `index.html`: `#card .voice` shares the `.kin` rule.

- [ ] **Step 2: Look at it.** `PORT=8124 tools/shot.sh card 'trains=1'` with the card opened (the G key; add a `card=1` URL option beside the others documented at the top of `main.js` if there is no way to open it from the URL). Open `scratch/shots/card.page.png`. Expected: the line "Voice: generic, nothing measured yet" under "Figures from: …", not clipped, not overlapping the sliders.

- [ ] **Step 3: Commit** `Engine card: whose voice the engine has`.

---

### Task 7: The first entries, and the documents

**Files:**
- Create: `voices/<id>.json` (at least one), `memory/measured-voices.md`
- Modify: `voices/index.json`, `AGENTS.md`, `memory/MEMORY.md`, `TODO.md`, `assets/CREDITS.md` (a short "Measured recordings" pointer to `voices/`, no file is added)

**Interfaces:**
- Consumes: everything above.

- [ ] **Step 1: Fetch a recording.** First choice: Freesound 248098, "Steam Train 3205 1" by Keith Selmes (South Devon Railway), filtered as Attribution. Open `https://freesound.org/people/Keith%20Selmes/sounds/248098/` once; confirm the licence shown on the page is CC-BY or CC0 (if it is anything else, check it against the measurable list in Global Constraints); take the `-hq.mp3` preview address from the page and download it with `curl` to `scratch/research/sounds/freesound-248098/`. One request at a time, several seconds apart; on HTTP 429 stop and wait, do not retry in a loop. Write `source.json` there by hand from the page. If Freesound cannot be reached, use a Wikimedia Commons recording of an identified engine instead (`https://commons.wikimedia.org/wiki/Category:Audio_files_of_steam_locomotives`), licence from its file page.

- [ ] **Step 2: Identify the engine and look up its facts** (class, cylinders and their position, driving-wheel diameter, gauge) from a source you name in `factsSource`. No. 3205 is believed to be a GWR 2251 class 0-6-0: confirm it; do not take it from this plan.

- [ ] **Step 3: Measure.** Save a whole-file spectrogram, read it (the Read tool shows PNGs), and pick the seconds for the exhaust (steady working beats, no whistle over them), the whistle and, if there is one, standing hiss. Run the tool on each with `--from/--to`, `--source` and `--spectrogram`. Check each draft against its spectrogram: are the bands where the energy is, are the partials on the lines, do the beat ticks sit on the beats? Correct by hand what is wrong and say what you changed in `measured.notes`. If the beats cannot be found cleanly, try another stretch or another recording rather than committing doubtful numbers.

- [ ] **Step 4: Write the entry,** add it to `voices/index.json`, `checked: "spectrogram, <agent>, <date>; not yet heard"`. Run `node tools/check-voices.mjs`. Expected: exit 0, and the match table showing which of our engines now take it and which stay generic, with reasons. Read the table: does each choice make sense?

- [ ] **Step 5: One real comparison.** For an engine the table gives this voice to: `tools/voice-render.sh` for each part it has, at a speed giving about the entry's `atBeatsPerS`, then `--compare` with `--scale` as the table says. Keep the printed tables in `scratch/voices/` and quote them in the commit message. Differences are reported, not judged (no tolerance has been agreed yet).

- [ ] **Step 6: A second entry if a recording allows** (candidates: Freesound 112379 "K183" by doubletrigger, a Victorian Railways K class; CC0 whistles 71778 by Bidone and 9923 by Heigh-hoo, which give whistle-only entries with no facts unless the engine can be identified). Same steps.

- [ ] **Step 7: Documents.**
  - `AGENTS.md`: Layout rows for `voices/`, `src/voices.js`, the new tools and `tests/`; "Checking your work" gains `npm test`, the Python test command, `node tools/check-voices.mjs` and the render-and-compare commands; the Hard rule on assets becomes: recordings *played in the game* must be CC0 or CC-BY and credited; recordings *measured* for `voices/` follow the list in `voices/README.md`, and are never committed; Known gaps: voices are checked by measurement and spectrogram, still not by ear; which engines are still generic; no tolerance agreed for the comparison.
  - `memory/measured-voices.md` (type `project`): the user's decision that recordings under licences we cannot use may be measured and only numbers kept; why (preserving the steam era's sound and making it freely usable); how to apply (the measurable list, provenance on every part, the 60-number rule, nearest-voice matching by facts). Add its line to `memory/MEMORY.md`.
  - `TODO.md`: Freesound API key and helper once the user has an account; tolerance for the comparison; the user to listen.

- [ ] **Step 8: Run everything:** `npm test`; the Python tests; `node tools/check-voices.mjs`; `node tools/check-layout.mjs`; `node tools/check-signals.mjs`. Expected: all pass.

- [ ] **Step 9: Commit** `Voices: first measured entries, and the rules for measuring recordings`.
