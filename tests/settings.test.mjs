// Tests for src/settings.js: the choice of a continuous voice (a drone, src/voices.js). The
// module reads the URL and the browser's storage as it is imported, so each case sets its own
// stand-ins first and imports a fresh copy (?case=<n>). ?try= is never saved: only the settings
// panel (setSetting) writes, and its choice rules over ?try= for the rest of the visit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRONES, droneVariant } from '../src/voices.js';

let fresh = 0;
const visit = (search = '', stored = {}) => {
  const writes = [];
  globalThis.location = { search };
  globalThis.localStorage = {
    getItem: k => stored[k] ?? null,
    setItem: (k, v) => { writes.push([k, v]); stored[k] = v; },
    removeItem: k => { delete stored[k]; },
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
test('with only the empty store the atomic voice is pulse', async () => {
  const { settings, writes } = visit('', {});
  assert.equal((await settings).voiceChoice('atomic'), 'pulse');
  assert.equal(writes.length, 0);
});

test('atomic try overrides for the visit; choosing saves voiceAtomic and leaves prop overridden until reload', async () => {
  const stored = { 'train-driver:settings': JSON.stringify({ voiceAtomic: 'low' }) };
  const { settings, writes } = visit('?try=atomic:bell,prop:rasp', stored);
  const s = await settings;
  assert.equal(s.voiceChoice('atomic'), 'bell');
  assert.equal(s.voiceChoice('prop'), 'rasp');
  assert.equal(writes.length, 0);
  s.setSetting('voiceAtomic', 'pulse');
  assert.equal(s.voiceChoice('atomic'), 'pulse');
  assert.equal(s.voiceChoice('prop'), 'rasp');             // prop's URL override survives until reload
  assert.equal(writes.length, 1);
  const saved = JSON.parse(writes[0][1]);
  assert.equal(saved.voiceAtomic, 'pulse');                // literal stored key
  assert.ok(!writes[0][1].includes('bell'));               // the try is not saved
  const again = await visit('', stored).settings;          // reload with what was saved
  assert.equal(again.voiceChoice('atomic'), 'pulse');
  assert.equal(again.voiceChoice('prop'), 'putter');
});

test('atomic unknown and inherited variants resolve to pulse', async () => {
  for (const bad of ['gone', '', undefined, null, 7, 'constructor', 'toString', '__proto__'])
    assert.equal(droneVariant('atomic', bad), 'pulse', String(bad));
  const byUrl = await visit('?try=atomic:nope', {}).settings;
  assert.equal(byUrl.voiceChoice('atomic'), 'nope');
  assert.equal(droneVariant('atomic', byUrl.voiceChoice('atomic')), 'pulse');
  const byStore = await visit('', { 'train-driver:settings': JSON.stringify({ voiceAtomic: 'gone' }) }).settings;
  assert.equal(byStore.voiceChoice('atomic'), 'gone');
  assert.equal(droneVariant('atomic', byStore.voiceChoice('atomic')), 'pulse');
});
