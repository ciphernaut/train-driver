// Tests for src/voices.js: the catalogue format, loading, matching, and what the synth plays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LIMITS, countNumbers, validateEntry, loadVoices, hash, rhythmFor, matchPart, voiceFor, voiceLine, exhaustBursts, whistlePlan, hissPlan, crossedAt, gallop, wheelRumble } from '../src/voices.js';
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
test('a part must say which seconds of the recording were used', () => {
  for (const [from, to] of [[undefined, 5], [1, undefined], [-1, 5], [5, 5], [6, 5], ['1', 5]]) {
    const e = structuredClone(twoCyl); e.exhaust.measured.fromS = from; e.exhaust.measured.toS = to;
    assert.match(problems(e), /exhaust\.measured.*(fromS|toS)/, `${from}..${to}`);
  }
});
test('an entry must say who measured it, with what, and how it was checked', () => {
  for (const f of ['measuredBy', 'tool', 'checked']) {
    const e = structuredClone(twoCyl); delete e[f];
    assert.match(problems(e), new RegExp(f));
    e[f] = '  '; assert.match(problems(e), new RegExp(f));
  }
});
test('facts must say where they come from', () => {
  const e = structuredClone(twoCyl); delete e.factsSource;
  assert.match(problems(e), /factsSource/);
});
test('a layout is inside or outside', () => {
  const e = structuredClone(twoCyl); e.facts.layout = 'sideways';
  assert.match(problems(e), /facts\.layout/);
});
test('a recording is found by its own name, not by what every object has', () => {
  for (const name of ['constructor', 'toString', '__proto__', 'hasOwnProperty']) {
    const e = structuredClone(twoCyl); e.hiss.measured.recording = name;
    assert.match(problems(e), /hiss.*not in recordings/, name);
  }
});
test('the 60 numbers are counted over the whole entry, not only its parts', () => {
  const e = structuredClone(twoCyl);
  e.recordings['test-1'].extra = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`n${i}`, Array.from({ length: 10 }, (_, j) => i * 10 + j)]));
  assert.ok(countNumbers(e.exhaust) + countNumbers(e.whistle) + countNumbers(e.hiss) < 60 && countNumbers(e) > 60);
  assert.match(problems(e), /60/);
});
test('figures no engine could have are refused', () => {
  const wild = [
    ['exhaust.bands.0.hz', 1e308], ['exhaust.bands.0.hz', 5], ['exhaust.bands.0.q', 500], ['exhaust.bands.0.q', 0.01], ['exhaust.bands.1.level', 3],
    ['exhaust.attackS', 4], ['exhaust.decayS', 60], ['exhaust.atBeatsPerS', 900], ['exhaust.unevenness', 23],
    ['whistle.partials.1.hz', 90000], ['whistle.partials.1.level', 1.5], ['whistle.openS', 30], ['whistle.riseCents', -2e6], ['whistle.riseCents', 9000],
    ['whistle.riseS', 60], ['whistle.breathLevel', 1.2], ['hiss.lowHz', 2], ['hiss.highHz', 5e5],
    ['facts.cylinders', 2.5], ['facts.cylinders', 12], ['facts.driverMm', 50], ['facts.driverMm', 1e6], ['facts.gaugeMm', 9], ['facts.units', 40],
    ['exhaust.measured.toS', 1e9],
  ];
  for (const [path, value] of wild) {
    const e = structuredClone(twoCyl), keys = path.split('.'), last = keys.pop();
    keys.reduce((o, k) => o[k], e)[last] = value;
    const field = `${keys[0]}.*${last}`;
    assert.match(problems(e), new RegExp(field), `${path} = ${value} was let through`);
  }
});
test('a beat that takes longer to come up than half the time to the next is refused', () => {
  const e = structuredClone(twoCyl); e.exhaust.attackS = 0.2; e.exhaust.atBeatsPerS = 5;
  assert.match(problems(e), /exhaust\.attackS.*half/);
});
test('the real figures of the catalogue and the fixtures are within the ranges', () => {
  const real = JSON.parse(readFileSync(new URL('../voices/gwr-2251-3205.json', import.meta.url), 'utf8'));
  for (const e of [real, twoCyl, whistleOnly]) assert.deepEqual(validateEntry(e), []);
});
test('no entry the validator passes can make the synthesiser plan anything but finite numbers', () => {
  // The edges of every range at once, played to an engine with the smallest and the largest wheels allowed.
  const finite = (v, at) => { if (typeof v === 'number') assert.ok(Number.isFinite(v), `${at} is ${v}`); else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) finite(x, `${at}.${k}`); };
  for (const [hz, q, s, cents] of [[20, 0.1, 1e-3, -2400], [20000, 30, 3, 2400], [20000, 0.1, 1e-3, 2400], [20, 30, 3, -2400]]) {
    const e = structuredClone(twoCyl);
    e.exhaust.bands = [{ hz, q, level: 1 }, { hz, q, level: 0.001 }]; e.exhaust.attackS = s > 1 ? 0.0125 : s; e.exhaust.decayS = s; e.exhaust.atBeatsPerS = s > 1 ? 40 : 0.05; e.exhaust.unevenness = 2;
    e.whistle.partials = [{ hz, level: 1 }, { hz, level: 0.001 }]; e.whistle.openS = s; e.whistle.riseCents = cents; e.whistle.riseS = s; e.whistle.breathLevel = 1;
    e.hiss = { ...e.hiss, lowHz: 20, highHz: 20000 };
    assert.deepEqual(validateEntry(e), []);
    for (const driverMm of [300, 3000]) {
      const v = voiceFor({ id: 'e', voice: e.id, facts: { ...twoCyl.facts, driverMm } }, [e]);
      for (const rate of [0.01, 5, 400]) finite(exhaustBursts(v, { rate, working: 1, beat: 0, big: 1, kind: 1 }), 'exhaust');
      finite(whistlePlan(v, { big: 1, kind: 1 }), 'whistle'); finite(hissPlan(v, { big: 1 }), 'hiss');
    }
  }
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
  assert.ok(ROSTER['train-loco-atomic'], 'Radium Queen is in the roster');
  const real = JSON.parse(readFileSync(new URL('../voices/gwr-2251-3205.json', import.meta.url), 'utf8'));
  for (const [id, e] of Object.entries(ROSTER)) {
    if (id === 'train-loco-atomic') {
      // This one invented pack has whole facts of its own so its beats and whistle match 3205,
      // with no kinId or voice pin: a fictitious class, mismatched wheel or missing fact fails here.
      assert.equal(e.kinId, undefined, id);
      assert.equal(e.voice, undefined, id);
      assert.deepEqual(e.facts, { arrangement: '6-8-6', cylinders: 2, layout: 'outside', driverMm: 1800, gaugeMm: 1435, units: 1 }, id);
      const v = voiceFor({ ...e, id }, [real]);
      assert.equal(v.from.exhaust.how, 'nearest', id);
      assert.equal(v.from.exhaust.entry.id, 'gwr-2251-3205', id);
      assert.deepEqual(v.rhythm, { beatsPerTurn: 4, units: 1 }, id);
      continue;
    }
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

// --- what the synth plays ----------------------------------------------------------
const plain = voiceFor(null, []);
const own = voiceFor({ id: 'e', kinId: 'test-two', facts: twoCyl.facts }, [twoCyl]);
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} is not ${b}`);

test('generic exhaust is exactly what sound.js played before voices', () => {
  const b = exhaustBursts(plain, { rate: 5, working: 1, beat: 1, big: 0, kind: 0 });
  assert.equal(b.length, 2);
  assert.deepEqual([b[0].freq, b[0].q, b[0].gain, b[0].attack, b[0].decay], [520, 0.9, 2.2, 0.006, 0.09]);
  assert.deepEqual([b[1].freq, b[1].q, b[1].gain, b[1].decay], [2340, 0.5, 0.55, 0.06]);
  assert.equal(b[0].tau, undefined);
  // a big engine is deeper, one beat in four a touch sharper, drifting is softer, and the decay is clamped
  near(exhaustBursts(plain, { rate: 5, working: 1, beat: 1, big: 1, kind: 0.5 })[0].freq, 520 - 260 + 60);
  near(exhaustBursts(plain, { rate: 5, working: 1, beat: 4, big: 0, kind: 0 })[0].freq, 572);
  near(exhaustBursts(plain, { rate: 5, working: 1, beat: -4, big: 0, kind: 0 })[0].freq, 572);
  near(exhaustBursts(plain, { rate: 5, working: 0.18, beat: 1, big: 0, kind: 0 })[0].gain, 2.2 * 0.18);
  assert.equal(exhaustBursts(plain, { rate: 1, working: 1, beat: 1, big: 0, kind: 0 })[0].decay, 0.26);
  assert.equal(exhaustBursts(plain, { rate: 50, working: 1, beat: 1, big: 0, kind: 0 })[1].decay, 0.03);
});
test('a measured exhaust plays its bands', () => {
  const b = exhaustBursts(own, { rate: 5, working: 1, beat: 1, big: 0.7, kind: 0.3 });
  assert.deepEqual(b.map(x => x.freq), [500, 2000]);
  assert.deepEqual(b.map(x => x.q), [1.2, 4]);
  near(b[0].tau, 0.08 / Math.LN10);                               // falls 20 dB in decayS at the measured rate
  near(b[1].gain / b[0].gain, 0.4); assert.equal(b[0].decay, undefined);
  near(b[0].attack, 0.006 / 0.8);                                 // a straight rise that takes attackS from 10% to 90%
});
test('a measured exhaust is as loud as the plain one would be for that engine', () => {
  // Noise through a band keeps power in proportion to its width, hz / q: summed over the bands, the same either way.
  const power = bursts => bursts.reduce((sum, x) => sum + x.gain ** 2 * x.freq / x.q, 0);
  for (const [big, kind, working] of [[0, 0, 1], [0.7, 0.3, 1], [1, 1, 0.18]]) {
    const at = { rate: 5, working, beat: 1, big, kind };
    near(power(exhaustBursts(own, at)) / power(exhaustBursts(plain, at)), 1, 1e-9);
  }
  const narrow = structuredClone(twoCyl); narrow.exhaust.bands = [{ hz: 192, q: 4, level: 1 }];   // one low, narrow band: far less noise gets through
  const v = voiceFor({ id: 'e', kinId: 'test-two', facts: twoCyl.facts }, [narrow]), at = { rate: 5, working: 1, beat: 1, big: 0, kind: 0 };
  near(power(exhaustBursts(v, at)) / power(exhaustBursts(plain, at)), 1, 1e-9);
  assert.ok(exhaustBursts(v, at)[0].gain > 8);            // so it is played that much harder
});
test('decay shortens as the beats come faster, within 0.03 to 0.4 s', () => {
  const tau = rate => exhaustBursts(own, { rate, working: 1, beat: 1, big: 0, kind: 0 })[0].tau * Math.LN10;
  near(tau(10), 0.04); near(tau(2.5), 0.16); near(tau(0.5), 0.4); near(tau(100), 0.03);
});
test('attack shortens as the beats come faster too, within 0.003 to 0.15 s', () => {
  const slow = structuredClone(twoCyl); slow.exhaust.attackS = 0.1; slow.exhaust.atBeatsPerS = 1.6;
  const v = voiceFor({ id: 'e', kinId: 'test-two', facts: twoCyl.facts }, [slow]);
  const attack = rate => exhaustBursts(v, { rate, working: 1, beat: 1, big: 0, kind: 0 })[0].attack;
  near(attack(1.6), 0.125); near(attack(8), 0.025); near(attack(0.2), 0.15); near(attack(1000), 0.003);   // `attack` is the whole straight rise: attackS / 0.8
  // A beat never takes longer to come up than the beats are apart, however slow the entry's was.
  for (const rate of [2, 6, 12, 25]) assert.ok(attack(rate) < 0.5 / rate + 1e-9, `at ${rate} a second the attack is ${attack(rate)}`);
});
test('one beat a turn is stronger by the unevenness', () => {
  const gain = beat => exhaustBursts(own, { rate: 5, working: 1, beat, big: 0, kind: 0 })[0].gain;
  near(gain(0) / gain(1), 1.2); near(gain(4) / gain(3), 1.2); near(gain(-4) / gain(2), 1.2); near(gain(2) / gain(1), 1);
  const three = voiceFor({ id: 't', kinId: 'test-two', facts: { ...twoCyl.facts, cylinders: 3 } }, [twoCyl]);
  const g3 = beat => exhaustBursts(three, { rate: 5, working: 1, beat, big: 0, kind: 0 })[0].gain;
  near(g3(6) / g3(4), 1.2); near(g3(4) / g3(1), 1);              // six beats to its turn, not four
});
test('generic whistle is the chord sound.js played before voices', () => {
  const w = whistlePlan(plain, { big: 0, kind: 0.5 });
  assert.deepEqual(w.partials.map(p => +p.hz.toFixed(6)), [370, 466.2, 555, 932.4]);
  assert.deepEqual(w.partials.map(p => p.level), [0.5, 0.38, 0.32, 0.08]);
  assert.equal(w.wave, 'triangle'); assert.equal(w.level, 0.5); assert.equal(w.rampS, 0.09); assert.equal(w.riseS, 0.16);
  near(2 ** (-w.riseCents / 1200), 0.93); near(2 ** (-w.sagCents / 1200), 0.95);
  assert.deepEqual(w.breath, { hz: 1110, q: 0.8, level: 0.22 });
  near(whistlePlan(plain, { big: 1, kind: 0 }).partials[0].hz, 210 * 0.995);   // lower for a big engine; each engine a touch off
});
test('a measured whistle plays its partials', () => {
  const w = whistlePlan(own, { big: 0.7, kind: 0.3 });
  assert.deepEqual(w.partials, [{ hz: 600, level: 1 }, { hz: 756, level: 0.7 }, { hz: 900, level: 0.5 }]);
  assert.equal(w.wave, 'sine');
  near(w.level * Math.sqrt((1 + 0.49 + 0.25) / 2), 0.25);         // its tones together as loud as the plain whistle's
  near(w.rampS, 0.1 / 0.8); near(w.riseS, 0.1 / 0.8);             // a straight rise takes openS to go from 10% to 90%
  near(w.riseCents, 80 / 0.9);                                    // measured when a tenth open, so it began a ninth further off
  assert.equal(w.breath.hz, 1800); assert.equal(w.breath.q, 0.8);
  // So that a fifth of the whole is breath, at 44.1 kHz: the tones' level is 0.25, the breath's
  // must be 0.25 * 0.2 / sqrt(1 - 0.04) = 0.051; noise through this band keeps 0.231 of its
  // level, and all of it passes the whistle's own gain (w.level, 0.268).
  near(w.breath.level, 0.051 / (0.2311 * 0.268), 0.01);
  assert.ok(whistlePlan(own, { big: 0, kind: 0, sampleRate: 48000 }).breath.level > w.breath.level);
});
test('a whistle whose pitch climbs longer than it takes to open', () => {
  const slow = structuredClone(twoCyl); Object.assign(slow.whistle, { openS: 0.04, riseCents: 200, riseS: 0.4 });
  assert.deepEqual(validateEntry(slow), []);
  const w = whistlePlan(voiceFor({ id: 'e', kinId: 'test-two', facts: twoCyl.facts }, [slow]), { big: 0, kind: 0 });
  near(w.rampS, 0.05);                                            // the level still opens as fast as measured
  near(w.riseS, 0.405); near(w.riseCents, 200 * 0.405 / 0.4);     // and the climb, measured from a tenth open, started 5 ms sooner
  slow.whistle.riseS = 0;
  assert.match(problems(slow), /whistle.*riseS/);
});
test('hiss', () => {
  assert.deepEqual(hissPlan(plain), { type: 'highpass', freq: 5200, q: 0.6 });
  const h = hissPlan(own);
  assert.equal(h.type, 'bandpass'); near(h.freq, Math.sqrt(3000 * 9000)); near(h.q, Math.sqrt(3) * Math.sqrt(3000 * 9000) / 6000);   // 6 dB down at 3000 and 9000
});

test('where in a frame a beat fell', () => {
  near(crossedAt(0.9, 1.1, 1), 0.5); near(crossedAt(1.9, 2.3, 1), 0.25); near(crossedAt(1.1, 0.9, 1), 0.5);   // forwards, and backwards
  near(crossedAt(-0.1, 0.3, 0.5), 0.25); near(crossedAt(0.25, 0.75, 0.5), 0.5);
  assert.equal(crossedAt(1, 1, 1), 0); assert.equal(crossedAt(0.2, 0.4, 1), 0);                                // nothing crossed
  for (const [a, b] of [[0.999, 1.001], [5, 9], [9, 5]]) { const f = crossedAt(a, b, 1); assert.ok(f >= 0 && f <= 1); }
});

// --- at speed: what the user's ear chose (2026-12-25) ----------------------------------
const four = { beatsPerTurn: 4, units: 1 }, six = { beatsPerTurn: 6, units: 1 };
test('slow beats are even: no gallop at 4 beats a second or under', () => {
  for (const rate of [0.5, 2, 4]) for (let beat = -3; beat < 9; beat++) assert.deepEqual(gallop(four, beat, rate), { strength: 1, lateS: 0 });
});
test('at speed the beats of a turn are unequal in strength and in time: a gallop', () => {
  const turn = [0, 1, 2, 3].map(beat => gallop(four, beat, 12));
  assert.equal(new Set(turn.map(g => g.strength)).size, 4);                       // no two alike
  assert.equal(Math.max(...turn.map(g => g.strength)), turn[0].strength);         // the first of the turn leads
  assert.equal(turn[0].lateS, 0);
  const db = turn.map(g => 20 * Math.log10(g.strength));
  assert.ok(Math.max(...db) - Math.min(...db) > 4 && Math.max(...db) - Math.min(...db) < 7, `a spread of ${Math.max(...db) - Math.min(...db)} dB`);
  for (const g of turn) assert.ok(g.lateS >= 0 && g.lateS <= 0.15 / 12);          // never more than 15% of the gap late
  assert.ok(turn[1].lateS > 0.1 / 12 && turn[3].lateS > 0.05 / 12);               // and two of them plainly so
});
test('a gallop is no louder than even beats', () => {
  for (const rhythm of [four, six]) {
    const n = rhythm.beatsPerTurn, power = Array.from({ length: n }, (_, beat) => gallop(rhythm, beat, 20).strength ** 2).reduce((a, b) => a + b) / n;
    near(power, 1, 0.01);
  }
});
test('the gallop comes in between 4 and 8 beats a second, and is whole from there', () => {
  const full = gallop(four, 1, 8), half = gallop(four, 1, 6);
  near(half.strength, 1 + 0.5 * (full.strength - 1)); near(half.lateS * 6, 0.5 * full.lateS * 8);
  near(gallop(four, 1, 30).strength, full.strength); near(gallop(four, 1, 30).lateS * 30, full.lateS * 8);   // late by the same share of the gap
});
test('the gallop goes by the place in the turn: every fourth beat alike, six places for three cylinders', () => {
  assert.deepEqual(gallop(four, 5, 12), gallop(four, 1, 12)); assert.deepEqual(gallop(four, -4, 12), gallop(four, 0, 12)); assert.deepEqual(gallop(four, -1, 12), gallop(four, 3, 12));
  assert.equal(new Set([0, 1, 2, 3, 4, 5].map(beat => gallop(six, beat, 12).strength)).size, 6);
  assert.deepEqual(gallop(six, 7, 12), gallop(six, 1, 12));
  assert.deepEqual(gallop({ beatsPerTurn: 8, units: 1 }, 3, 12), { strength: 1, lateS: 0 });   // a rhythm with no pattern stays even
});
test('the wheels rumble half as loud as they first did, growing with speed', () => {
  near(wheelRumble(11).gain, 0.25); near(wheelRumble(22).gain, 0.5); near(wheelRumble(100).gain, 0.7); near(wheelRumble(0).gain, 0);
  near(wheelRumble(20).hz, 190);
  near(wheelRumble(0, 12).gain, 1); near(wheelRumble(0, 12).hz, 90 + 360);       // a wreck sliding grinds as it did
});

// --- a whistle worked out from the size of a real one (no recording) -----------------------
const chime = () => ({
  schemaVersion: '1.0.0', id: 'test-chime', classId: 'test-road-chime', class: 'Test Road 3-chime whistle',
  whistle: {
    partials: [{ hz: 498, level: 1 }, { hz: 398.4, level: 1 }, { hz: 332, level: 1 }],
    calculated: { document: 'chart', rule: 'hz = 15936 / (4 x inches)', chambersIn: [8, 10, 12], notes: '' },
  },
  documents: { chart: { site: 'Nowhere', url: 'https://example.invalid/chart', title: 'A chart', author: 'the tests', licence: 'none stated', retrieved: '2026-12-25' } },
  measuredBy: 'nobody', tool: 'none', checked: 'not yet',
});
test('a whistle may be calculated from a document, and then needs only its notes', () => assert.deepEqual(validateEntry(chime()), []));
test('a calculated whistle says which document, by what rule, from which chamber lengths', () => {
  const broke = (change, want) => { const e = chime(); change(e); assert.match(problems(e), want); };
  broke(e => { e.whistle.calculated.document = 'gone'; }, /whistle\.calculated.*gone.*not in documents/);
  broke(e => { e.whistle.calculated.document = 'constructor'; }, /not in documents/);
  broke(e => { delete e.whistle.calculated.rule; }, /whistle\.calculated\.rule/);
  broke(e => { delete e.whistle.calculated.chambersIn; }, /chambersIn/);
  broke(e => { e.whistle.calculated.chambersIn = [8, 10]; }, /chambersIn.*one.*each/);
  broke(e => { e.whistle.calculated.chambersIn = [8, 10, 900]; }, /chambersIn/);
  broke(e => { delete e.documents.chart.licence; }, /document chart has no licence/);
  broke(e => { delete e.documents; }, /not in documents/);
});
test('a part is measured or calculated, never both and never neither; only a whistle can be calculated', () => {
  const both = chime(); both.whistle.measured = { recording: 'r', fromS: 0, toS: 1 };
  assert.match(problems(both), /whistle.*both/);
  const neither = chime(); delete neither.whistle.calculated;
  assert.match(problems(neither), /whistle\.measured is missing.*calculated/);
  const e = structuredClone(twoCyl); delete e.exhaust.measured; e.exhaust.calculated = chime().whistle.calculated; e.documents = chime().documents;
  assert.match(problems(e), /exhaust.*only a whistle/);
});
test('a measured whistle must still say how it opens, climbs and breathes', () => {
  for (const f of ['openS', 'riseCents', 'breathLevel']) { const e = structuredClone(twoCyl); delete e.whistle[f]; assert.match(problems(e), new RegExp(`whistle\\.${f}`)); }
});
test('a calculated whistle opens, climbs and breathes as the plain one does, and is played at its own pitch', () => {
  const engine = { ...saddle, voice: 'test-chime' }, v = voiceFor(engine, [chime(), twoCyl]);
  assert.equal(v.from.whistle.how, 'pinned'); assert.equal(v.from.exhaust.how, 'nearest');          // the chime has no exhaust to give
  assert.deepEqual(v.whistle.partials.map(p => p.hz), [498, 398.4, 332]);                            // chosen by name: not shifted
  assert.equal(v.whistle.calculated, undefined);                                                    // where it came from is not for the synthesiser
  const filled = chime(); Object.assign(filled.whistle, { openS: 0.072, riseCents: 113, riseS: 0.151, breathLevel: 0.2 });
  assert.deepEqual(whistlePlan(v, { big: 0.5, kind: 0.5 }), whistlePlan(voiceFor(engine, [filled, twoCyl]), { big: 0.5, kind: 0.5 }));
  const w = whistlePlan(v, { big: 0.5, kind: 0.5 });
  assert.equal(w.wave, 'sine'); near(w.level * Math.sqrt(3 / 2), 0.25); near(w.rampS, 0.09);
});
test('a whistle borrowed as the nearest is still shifted, one chosen by name is not', () => {
  assert.notEqual(voiceFor(saddle, [twoCyl]).whistle.partials[0].hz, 600);
  assert.equal(voiceFor({ ...saddle, voice: twoCyl.id }, [twoCyl]).whistle.partials[0].hz, 600);
});
test('the card says a calculated whistle was worked out, not recorded', () => {
  const line = voiceLine(voiceFor({ ...saddle, voice: 'test-chime' }, [chime(), twoCyl]));
  assert.match(line, /exhaust and hiss from Test two-cylinder class No\. 1 \(nearest/);
  assert.match(line, /whistle from Test Road 3-chime whistle \(chosen by name, worked out from its dimensions\)/);
});
test('the Copper Kestrel whistles with the Milwaukee Road chime, each note from its chamber by the chart\'s rule', () => {
  const entry = JSON.parse(readFileSync(new URL('../voices/milwaukee-road-6-chime.json', import.meta.url), 'utf8'));
  assert.deepEqual(validateEntry(entry), []);
  assert.deepEqual(entry.whistle.calculated.chambersIn, [5.5, 7, 8.375, 9.875, 11.375, 12.875]);
  entry.whistle.partials.forEach((p, i) => near(p.hz, 15936 / (4 * entry.whistle.calculated.chambersIn[i]), 0.05));
  const real = JSON.parse(readFileSync(new URL('../voices/gwr-2251-3205.json', import.meta.url), 'utf8'));
  const v = voiceFor(engineFor('train-loco-steampunk'), [real, entry]);
  assert.equal(v.from.whistle.entry.id, 'milwaukee-road-6-chime'); assert.equal(v.from.exhaust.entry.id, 'gwr-2251-3205');
  assert.equal(v.whistle.partials.length, 6); near(v.whistle.partials[0].hz, 724.4, 0.05);
  for (const id of ['train-loco-pacific', 'train-loco-saddle', 'train-loco-garratt']) assert.equal(voiceFor(engineFor(id), [real, entry]).from.whistle.entry.id, 'gwr-2251-3205');   // nobody else gets it
});
