// The facts on an engine's card (src/roster.js, `card`), held against the packs and the worlds.
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from './assert.mjs';
import { ROSTER, TYPES, GIVES, engineFacts } from '../src/roster.js';
import { WORLDS } from '../src/worlds.js';
import { canSet } from '../src/gauge.js';

const manifest = id => JSON.parse(readFileSync(new URL(`../packs/${id}/manifest.json`, import.meta.url), 'utf8'));

test('every engine in the roster has its facts, a type and a class', () => {
  for (const [id, e] of Object.entries(ROSTER)) {
    assert.ok(TYPES.includes(e.card?.type), `${id}: type`);
    assert.ok(GIVES.includes(e.card.gives), `${id}: class`);
    assert.ok(WORLDS.some(w => w.name === e.card.line), `${id}: line`);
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
  assert.equal(engineFacts('bare', null, { bare: { name: 'Bare' } }), null);
});
