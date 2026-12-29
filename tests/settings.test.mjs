// Tests for src/settings.js: the choice of a continuous voice (a drone, src/voices.js). The
// module reads the URL and the browser's storage as it is imported, so each case sets its own
// stand-ins first and imports a fresh copy (?case=<n>). ?try= is never saved: only the settings
// panel (setSetting) writes, and its choice rules over ?try= for the rest of the visit.
import { test } from 'node:test';
import assert from './assert.mjs';
import { DRONES, droneVariant } from '../src/voices.js';

let fresh = 0;
const visit = (search = '', stored = {}) => {
  const writes = [];
  globalThis.location = { search };
  globalThis.localStorage = {
    getItem: k => stored[k] ?? null,
    setItem: (k, v) => { writes.push([k, v]); stored[k] = v; },
    removeItem: k => { delete stored[k]; },
    get length() { return Object.keys(stored).length; },
    key: i => Object.keys(stored)[i] ?? null,
  };
  return { settings: import(`../src/settings.js?case=${++fresh}`), writes };
};

test('with nothing said, the choice is the default', async () => {
  const { settings } = visit('', {});
  assert.equal((await settings).voiceChoice('prop'), 'putter');
});

test('?try= wins for the visit and is not saved', async () => {
  const { settings, writes } = visit('?try=prop:rasp', {});
  assert.equal((await settings).voiceChoice('prop'), 'rasp');
  assert.equal(writes.length, 0);
});

test('a stored choice is used', async () => {
  const { settings } = visit('', { 'train-driver:settings': JSON.stringify({ voiceProp: 'drone' }) });
  assert.equal((await settings).voiceChoice('prop'), 'drone');
});

test('a name that does not exist comes back as written, from the URL or from storage, and resolves to the default', async () => {
  const byUrl = await visit('?try=prop:nope', {}).settings;
  assert.equal(byUrl.voiceChoice('prop'), 'nope');
  assert.equal(droneVariant('prop', byUrl.voiceChoice('prop')), 'putter');
  const byStore = await visit('', { 'train-driver:settings': JSON.stringify({ voiceProp: 'gone' }) }).settings;
  assert.equal(byStore.voiceChoice('prop'), 'gone');
  assert.equal(droneVariant('prop', byStore.voiceChoice('prop')), 'putter');
});

test('choosing in the panel clears the ?try= for that drive and is saved', async () => {
  const { settings, writes } = visit('?try=prop:rasp', {});
  const s = await settings;
  s.setSetting('voiceProp', 'drone');
  assert.equal(s.voiceChoice('prop'), 'drone');
  assert.equal(writes.length, 1);
  assert.equal(JSON.parse(writes[0][1]).voiceProp, 'drone');
  assert.ok(!writes[0][1].includes('rasp'));
});

test('?try= that is malformed is ignored', async () => {
  for (const bad of ['?try=', '?try=prop', '?try=:rasp', '?try=nope:rasp']) {
    const { settings, writes } = visit(bad, {});
    assert.equal((await settings).voiceChoice('prop'), 'putter', bad);
    assert.equal(writes.length, 0, bad);
  }
});

test('?try= naming a drive in another case names nothing: no key is made, nothing is overridden', async () => {
  for (const wrong of ['?try=Prop:rasp', '?try=PROP:rasp', '?try=pRop:drone']) {
    const { settings, writes } = visit(wrong, {});
    assert.equal((await settings).voiceChoice('prop'), 'putter', wrong);
    assert.equal(writes.length, 0, wrong);
  }
});

test('?try= holds both kinds of entry: a whistle id is ignored, a drive variant is kept', async () => {
  const { settings, writes } = visit('?try=belle-p8,prop:rasp', {});
  assert.equal((await settings).voiceChoice('prop'), 'rasp');
  assert.equal(writes.length, 0);
});

test('?try=turbine:rush is heard for the visit, beside a trolley choice', async () => {
  const { settings, writes } = visit('?try=prop:rasp,turbine:rush', {});
  const s = await settings;
  assert.equal(s.voiceChoice('prop'), 'rasp');
  assert.equal(s.voiceChoice('turbine'), 'rush');
  assert.equal(writes.length, 0);              // a visit is saved nowhere
  s.setSetting('voiceProp', 'drone');          // choosing one clears only its own override
  assert.equal(s.voiceChoice('prop'), 'drone');
  assert.equal(s.voiceChoice('turbine'), 'rush');
  // A fresh visit with the saved settings and no URL override: the trolley choice is kept, the try is not.
  const again = await visit('', { 'train-driver:settings': JSON.stringify({ voiceProp: 'drone' }) }).settings;
  assert.equal(again.voiceChoice('prop'), 'drone');
  assert.equal(again.voiceChoice('turbine'), 'whine');
});

test('every drive with a drone has its default variant among the settings', async () => {
  const { settings } = visit('', {});
  const { DEFAULTS } = await settings;
  for (const [drive, d] of Object.entries(DRONES)) {
    const key = 'voice' + drive[0].toUpperCase() + drive.slice(1);
    // The default must name one of the drive's own variants: 'constructor' or 'toString' come
    // from Object.prototype, not from the drive, so a default both sides wrongly agree on still
    // fails here where a plain string comparison would pass it.
    assert.ok(Object.hasOwn(d.variants, d.default), `${drive}: ${d.default} is not one of its own variants`);
    assert.ok(Object.hasOwn(d.variants, DEFAULTS[key]), `${drive}: ${DEFAULTS[key]} is not one of its own variants`);
    assert.equal(DEFAULTS[key], d.default, drive);
  }
});

// --- Task 5: the atomic pile hum's choice --------------------------------------------------
test('with only the empty store the atomic voice is mid', async () => {
  const { settings, writes } = visit('', {});
  assert.equal((await settings).voiceChoice('atomic'), 'mid');
  assert.equal(writes.length, 0);
});

test('atomic try overrides for the visit; choosing saves voiceAtomic and leaves prop overridden until reload', async () => {
  const stored = { 'train-driver:settings': JSON.stringify({ voiceAtomic: 'pulse' }) };
  const { settings, writes } = visit('?try=atomic:hum,prop:rasp', stored);
  const s = await settings;
  assert.equal(s.voiceChoice('atomic'), 'hum');
  assert.equal(s.voiceChoice('prop'), 'rasp');
  assert.equal(writes.length, 0);
  s.setSetting('voiceAtomic', 'mid');
  assert.equal(s.voiceChoice('atomic'), 'mid');
  assert.equal(s.voiceChoice('prop'), 'rasp');             // prop's URL override survives until reload
  assert.equal(writes.length, 1);
  const saved = JSON.parse(writes[0][1]);
  assert.equal(saved.voiceAtomic, 'mid');                // literal stored key
  assert.ok(!writes[0][1].includes('hum'));               // the try is not saved
  const again = await visit('', stored).settings;          // reload with what was saved
  assert.equal(again.voiceChoice('atomic'), 'mid');
  assert.equal(again.voiceChoice('prop'), 'putter');
});

test('atomic unknown and inherited variants resolve to mid', async () => {
  for (const bad of ['gone', '', undefined, null, 7, 'constructor', 'toString', '__proto__'])
    assert.equal(droneVariant('atomic', bad), 'mid', String(bad));
  const byUrl = await visit('?try=atomic:nope', {}).settings;
  assert.equal(byUrl.voiceChoice('atomic'), 'nope');
  assert.equal(droneVariant('atomic', byUrl.voiceChoice('atomic')), 'mid');
  const byStore = await visit('', { 'train-driver:settings': JSON.stringify({ voiceAtomic: 'gone' }) }).settings;
  assert.equal(byStore.voiceChoice('atomic'), 'gone');
  assert.equal(droneVariant('atomic', byStore.voiceChoice('atomic')), 'mid');
});

// --- What the player has found, seen and earned (the engine cards) --------------------------
const KEY = 'train-driver:settings', kept = o => ({ [KEY]: JSON.stringify(o) });

test('found before there were cards: the engine is met, ahead of what is met later', async () => {
  const s = await visit('', kept({ found: 'train-loco-gyro' })).settings;
  assert.deepEqual(s.gotCards(), ['train-loco-gyro']);
  s.markSeen('b');
  assert.deepEqual(s.gotCards(), ['train-loco-gyro', 'b']);
});

test('seeing an engine found before there were cards does not move its number', async () => {
  const stored = kept({ found: 'a' }), s = await visit('', stored).settings;
  s.markSeen('b');
  s.markSeen('a');
  assert.deepEqual(s.gotCards(), ['a', 'b']);
  assert.deepEqual((await visit('', stored).settings).gotCards(), ['a', 'b']);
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

test('an improvement marked with a wrong word, or none, leaves the mark as it was', async () => {
  const { settings, writes } = visit('', kept({ improve: 'q:can,r:done' })), s = await settings;
  for (const wrong of [undefined, 'maybe', '', 'Done', true, 'constructor']) { s.setImprovement('q', wrong); s.setImprovement('new', wrong); }
  assert.deepEqual(['q', 'r', 'new'].map(s.improvementOf), ['can', 'done', null]);
  assert.equal(writes.length, 0);
});

test('?improve= alone speaks for all: what is kept as found and met is not looked at', async () => {
  const s = await visit('?improve=x:can', kept({ found: 'x', met: 'x,y' })).settings;
  assert.deepEqual([s.gotCards(), s.hasFound('x'), s.hasMet('y'), s.improvementOf('x')], [[], false, false, 'can']);
});

test('back to defaults keeps what was found, met and earned, the changes shown, and the world and its trains', async () => {
  const mine = { found: 'a', met: 'a,b', improve: 'b:can', seen: 5, world: 'scene-steelworks', loco: 'train-loco-prop', trainCount: 4, grow: '7', growLong: 300 };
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

test('driving lamps default to each, keep one beam and reject unknown modes', async () => {
  assert.equal((await visit().settings).DEFAULTS.beams, 'each');
  assert.equal((await visit('', kept({ beams: 'one' })).settings).settings.beams, 'one');
  assert.equal((await visit('', kept({ beams: 'two' })).settings).settings.beams, 'each');
});

test('a valid beams address overrides the panel for this visit without changing storage', async () => {
  for (const beams of ['one', 'each', 'two']) {
    const { settings, writes } = visit('?beams=' + beams, kept({ beams: 'one' }));
    const s = await settings;
    assert.equal(s.beamOverride, beams === 'two' ? null : beams);
    assert.equal(s.settings.beams, 'one');
    assert.equal(writes.length, 0);
  }
});
