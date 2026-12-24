// Tests for src/voices.js: the catalogue format, loading, matching, and what the synth plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, countNumbers, validateEntry, loadVoices } from '../src/voices.js';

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
