// Tests for src/voices.js: the catalogue format, loading, matching, and what the synth plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, countNumbers, validateEntry, loadVoices, hash, rhythmFor, matchPart, voiceFor, voiceLine } from '../src/voices.js';
import { ROSTER, engineFor } from '../src/roster.js';

const fixture = name => JSON.parse(readFileSync(new URL(`./fixtures/voices/${name}.json`, import.meta.url), 'utf8'));
const twoCyl = fixture('test-two-cyl'), whistleOnly = fixture('test-whistle-only'), tooBig = fixture('test-too-big');
const problems = e => validateEntry(e).join('\n');

// --- the format ------------------------------------------------------------------
test('the limits are 60 numbers and 12 to an array', () => assert.deepEqual(LIMITS, { numbers: 60, array: 12 }));
test('countNumbers counts every number at any depth', () => assert.equal(countNumbers({ a: 1, b: [2, { c: 3 }], d: 'x', e: null }), 3));
test('a full entry is valid', () => assert.deepEqual(validateEntry(twoCyl), []));
test('a whistle-only entry with no facts is valid', () => assert.deepEqual(validateEntry(whistleOnly), []));
test('an array over 12 is refused', () => assert.match(problems(tooBig), /12/));
test('over 60 numbers is refused', () => {
  const e = structuredClone(twoCyl);
  for (let i = 0; i < 40; i++) e.exhaust[`extra${i}`] = i + 1;
  assert.ok(countNumbers(e.exhaust) + countNumbers(e.whistle) + countNumbers(e.hiss) > 60);
  assert.match(problems(e), /60/);
});
test('a part with no provenance is refused', () => {
  const e = structuredClone(twoCyl); delete e.exhaust.measured;
  assert.match(problems(e), /exhaust.*measured/);
});
test('a measured block naming an unknown recording is refused', () => {
  const e = structuredClone(twoCyl); e.whistle.measured.recording = 'nobody-knows';
  assert.match(problems(e), /whistle.*nobody-knows/);
});
test('a recording missing its licence is refused', () => {
  const e = structuredClone(twoCyl); delete e.recordings['test-1'].licence;
  assert.match(problems(e), /test-1.*licence/);
});
test('an entry with no parts is refused', () => {
  const e = structuredClone(whistleOnly); delete e.whistle;
  assert.match(problems(e), /no parts|at least one/);
});
test('a band with a frequency of zero is refused', () => {
  const e = structuredClone(twoCyl); e.exhaust.bands[1].hz = 0;
  assert.match(problems(e), /exhaust.*hz/);
});
test('the strongest level must be 1', () => {
  const e = structuredClone(twoCyl); e.whistle.partials[0].level = 0.9;
  assert.match(problems(e), /whistle.*level/);
});
test('facts, if given, must be whole', () => {
  const e = structuredClone(twoCyl); delete e.facts.driverMm;
  assert.match(problems(e), /facts.*driverMm/);
});
test('something that is not an entry at all is refused, not thrown on', () => {
  for (const junk of [null, 7, 'x', [], {}]) assert.ok(validateEntry(junk).length > 0);
});

// --- loading ---------------------------------------------------------------------
const quiet = async fn => { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } };
test('loadVoices skips what is missing, malformed or invalid and never rejects', async () => {
  const files = { 'v/index.json': '{"entries":["a","gone","bad","big"]}', 'v/a.json': JSON.stringify(twoCyl), 'v/bad.json': '{oops', 'v/big.json': JSON.stringify(tooBig) };
  const fetchFn = async url => files[url] === undefined ? { ok: false, status: 404 } : { ok: true, json: async () => JSON.parse(files[url]) };
  const got = await quiet(() => loadVoices('v/', fetchFn));
  assert.deepEqual(got.map(e => e.id), [twoCyl.id]);
});
test('loadVoices with no index gives an empty catalogue', async () => {
  assert.deepEqual(await quiet(() => loadVoices('v/', async () => ({ ok: false, status: 404 }))), []);
});
test('loadVoices survives a fetch that throws, and an index that is not a list', async () => {
  assert.deepEqual(await quiet(() => loadVoices('v/', async () => { throw new Error('offline'); })), []);
  assert.deepEqual(await quiet(() => loadVoices('v/', async () => ({ ok: true, json: async () => ({ entries: 'nope' }) }))), []);
});

// --- matching an engine to a voice -------------------------------------------------
const saddle = { id: 'e-saddle', kinId: 'none-yet', facts: { cylinders: 2, layout: 'inside', driverMm: 1300, gaugeMm: 1435, units: 1 } };
const express = { id: 'e-express', kinId: 'none-yet', facts: { cylinders: 2, layout: 'outside', driverMm: 2300, gaugeMm: 1435, units: 1 } };
const threeCyl = (() => { const e = structuredClone(twoCyl); e.id = 'test-three-cyl'; e.classId = 'test-three'; e.class = 'Test three-cylinder class'; e.facts.cylinders = 3; e.facts.driverMm = 1300; return e; })();

test('hash gives the same number in 0..1 for the same name', () => {
  assert.equal(hash('abc'), hash('abc')); assert.notEqual(hash('abc'), hash('abd'));
  for (const s of ['', 'a', 'train-loco-pacific']) assert.ok(hash(s) >= 0 && hash(s) < 1);
});
test('rhythm', () => {
  assert.deepEqual(rhythmFor({ cylinders: 2, units: 1 }), { beatsPerTurn: 4, units: 1 });
  assert.deepEqual(rhythmFor({ cylinders: 3, units: 1 }), { beatsPerTurn: 6, units: 1 });
  assert.deepEqual(rhythmFor({ cylinders: 2, units: 2 }), { beatsPerTurn: 4, units: 2 });
  assert.deepEqual(rhythmFor(undefined), { beatsPerTurn: 4, units: 1 });
});
test('own class wins and is not scaled', () => {
  const m = matchPart({ ...saddle, kinId: 'test-two' }, [twoCyl], 'exhaust');
  assert.equal(m.how, 'own'); assert.equal(m.scale, 1); assert.equal(m.entry, twoCyl);
  const v = voiceFor({ ...saddle, kinId: 'test-two' }, [twoCyl]);
  assert.equal(v.exhaust.bands[0].hz, 500); assert.equal(v.whistle.partials[0].hz, 600);
});
test('nearest is scaled by driving-wheel size', () => {
  const v = voiceFor(saddle, [twoCyl]);                 // 1575 / 1300
  assert.equal(v.from.exhaust.how, 'nearest');
  assert.ok(Math.abs(v.exhaust.bands[0].hz - 500 * 1575 / 1300) < 0.5);
  assert.ok(Math.abs(v.exhaust.bands[1].hz - 2000 * 1575 / 1300) < 0.5);
  assert.equal(v.exhaust.measured, undefined);
  assert.equal(twoCyl.exhaust.bands[0].hz, 500);        // the catalogue itself is left alone
});
test('too unlike keeps the generic voice', () => {       // 2300 / 1575 = 1.46 > 1.4
  const v = voiceFor(express, [twoCyl]);
  assert.equal(v.exhaust, null); assert.equal(v.from.exhaust.how, 'generic'); assert.match(v.from.exhaust.why, /1575/);
  assert.equal(v.whistle, null); assert.equal(v.hiss, null);
});
test('same cylinders beats nearer wheels', () => {
  assert.equal(voiceFor(saddle, [threeCyl, twoCyl]).from.exhaust.entry, twoCyl);
  assert.equal(voiceFor({ ...saddle, facts: { ...saddle.facts, cylinders: 3 } }, [twoCyl, threeCyl]).from.exhaust.entry, threeCyl);
});
test('a borrowed whistle is shifted per engine, within 3%', () => {
  const a = voiceFor(saddle, [twoCyl]).whistle.partials[0].hz, b = voiceFor({ ...saddle, id: 'e-other' }, [twoCyl]).whistle.partials[0].hz;
  assert.notEqual(a, b); for (const hz of [a, b]) assert.ok(Math.abs(hz / 600 - 1) <= 0.03);
  const v = voiceFor(saddle, [twoCyl]);                 // every partial moves together, so the chord is kept
  assert.ok(Math.abs(v.whistle.partials[1].hz / v.whistle.partials[0].hz - 756 / 600) < 1e-9);
});
test('an entry with no facts is never matched by facts', () => assert.equal(voiceFor(saddle, [whistleOnly]).whistle, null));
test('a pinned voice is used whatever its facts', () => {
  const v = voiceFor({ ...saddle, voice: whistleOnly.id }, [whistleOnly]);
  assert.equal(v.from.whistle.how, 'pinned'); assert.equal(v.from.whistle.scale, 1); assert.equal(v.exhaust, null);
});
test('a pin naming nothing in the catalogue is ignored', () => assert.equal(voiceFor({ ...saddle, voice: 'gone' }, [twoCyl]).from.exhaust.how, 'nearest'));
test('parts match independently', () => {
  const noWhistle = structuredClone(twoCyl); delete noWhistle.whistle;
  const v = voiceFor({ ...saddle, voice: whistleOnly.id }, [noWhistle, whistleOnly]);
  assert.equal(v.from.exhaust.how, 'nearest'); assert.equal(v.from.exhaust.entry.id, twoCyl.id);
  assert.equal(v.from.whistle.how, 'pinned'); assert.equal(v.from.whistle.entry, whistleOnly);
  assert.equal(v.from.hiss.how, 'nearest');
});
test('no engine, no facts, no catalogue: generic and four beats', () => {
  for (const v of [voiceFor(null, [twoCyl]), voiceFor({ id: 'x' }, [twoCyl]), voiceFor(saddle, [])]) {
    assert.deepEqual(v.rhythm, { beatsPerTurn: 4, units: 1 }); assert.equal(v.exhaust, null); assert.equal(v.whistle, null); assert.equal(v.hiss, null);
    for (const p of ['exhaust', 'whistle', 'hiss']) assert.equal(v.from[p].how, 'generic');
  }
});
test('the rhythm is the engine\'s own, whatever voice it borrows', () => {
  const garratt = { id: 'g', facts: { cylinders: 2, layout: 'outside', driverMm: 1600, gaugeMm: 1435, units: 2 } };
  const v = voiceFor(garratt, [twoCyl]);
  assert.deepEqual(v.rhythm, { beatsPerTurn: 4, units: 2 }); assert.equal(v.from.exhaust.how, 'nearest');
  assert.deepEqual(voiceFor({ id: 't', facts: { ...saddle.facts, cylinders: 3 } }, [twoCyl]).rhythm, { beatsPerTurn: 6, units: 1 });
});
test('the card line', () => {
  assert.equal(voiceLine(voiceFor(saddle, [])), 'Voice: generic, nothing measured yet');
  assert.match(voiceLine(voiceFor(saddle, [twoCyl])), /^Voice: .*Test two-cylinder class No\. 1.*nearest.*1575 mm against 1300 mm/);
  assert.match(voiceLine(voiceFor({ ...saddle, kinId: 'test-two' }, [twoCyl])), /^Voice: .*own class/);
  const noWhistle = structuredClone(twoCyl); delete noWhistle.whistle;
  assert.match(voiceLine(voiceFor(saddle, [noWhistle])), /exhaust and hiss.*whistle generic/);
});

// --- the roster ------------------------------------------------------------------
test('every roster engine with a real class has whole facts', () => {
  for (const [id, e] of Object.entries(ROSTER)) {
    if (!e.kinId) { assert.equal(e.facts, undefined, id); continue; }
    for (const f of ['cylinders', 'driverMm', 'gaugeMm', 'units']) assert.ok(e.facts[f] > 0, `${id} ${f}`);
    assert.match(e.facts.layout, /^(inside|outside)$/, id);
  }
  assert.deepEqual(ROSTER['train-loco-garratt'].facts.units, 2);
});
test('engineFor carries the facts through, and an unknown pack has none', () => {
  assert.equal(engineFor('train-loco-pacific').facts.driverMm, 2000);
  assert.equal(engineFor('train-loco-pacific').kinId, 'drg-01');
  assert.equal(engineFor('no-such-pack').facts, undefined);
  assert.deepEqual(voiceFor(engineFor('no-such-pack'), [twoCyl]).rhythm, { beatsPerTurn: 4, units: 1 });
});
