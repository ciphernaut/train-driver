// The engine cards: the facts on them (src/roster.js, `card`), held against the packs and the worlds;
// which cards the player has and what a front says (src/collection.js); and a change made on a card
// given to every engine of its pack (`giveTo` in src/roster.js).
import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from './assert.mjs';
import { ROSTER, TYPES, GIVES, engineFacts, engineFor, giveTo } from '../src/roster.js';
import { cardIds, cardNumber, cardFront } from '../src/collection.js';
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

// The words a card may print for each class of what comes off (`gives`), and the types for each driving law.
const WORDS = { smoke: ['smoke and steam'], fumes: ['fumes'], steam: ['vented steam'], none: ['nothing'] };
const BY_DRIVE = { piston: ['Steam'], turbine: ['Turbine'], prop: ['Propeller'], gyro: ['Gyroscope'], atomic: ['Atomic'] };
test('the words printed agree with the class the rules read, and the type with the drive', () => {
  for (const [id, e] of Object.entries(ROSTER)) for (const state of [null, 'can']) {
    const f = engineFacts(id, state);
    assert.ok(WORDS[f.gives]?.includes(f.givesOff), `${id}: gives off "${f.givesOff}", class ${f.gives}`);
    assert.ok(BY_DRIVE[e.drive || 'piston']?.includes(f.type), `${id}: type ${f.type}, drive ${e.drive || 'piston'}`);
  }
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
  assert.deepEqual(engineFacts('train-loco-gyro', 'done'), engineFacts('train-loco-gyro'));
  assert.equal(engineFacts('no-such-pack'), null);
  assert.equal(engineFacts('bare', null, { bare: { name: 'Bare' } }), null);
});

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
  const figures = e => [e.name, e.powerKW, e.effortKN, e.topKmh, e.weightT], saddle = figures(c);
  const mine = { name: 'Mabel', powerKW: 1234, effortKN: 111, topKmh: 90, weightT: 77 };
  giveTo([a, null, b, c], { ...a, ...mine });
  assert.deepEqual(figures(a), ['Mabel', 1234, 111, 90, 77]);
  assert.deepEqual(figures(b), ['Mabel', 1234, 111, 90, 77]);
  assert.deepEqual(figures(c), saddle);
});
