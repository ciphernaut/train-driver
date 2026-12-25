// The headless run (tools/run-world.mjs): trains on the default line keep clear of each other
// and call where they should.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runWorld } from '../tools/run-world.mjs';
import { DEFAULT_LAYOUT } from '../src/layout.js';

const TWO = [
  { name: 'Coaches', service: 'passenger', locos: ['train-loco-pacific'], rake: Array(4).fill('train-coach-teak'), label: 'start', alongM: 60 },
  { name: 'Goods', service: 'freight', locos: ['train-loco-garratt'], rake: ['train-wagon-van', 'train-wagon-open', 'train-wagon-tank'], label: 'start', alongM: 1700 },
];

test('two trains on the default line call at their stops and never meet', async () => {
  const run = await runWorld({ layout: DEFAULT_LAYOUT, trains: TWO, seconds: 3000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.equal(run.clashed, null);
  assert.deepEqual(run.derailed, []);
  assert.ok(run.calls['Ashby Vale'].passenger >= 2, JSON.stringify(run.calls));
  assert.ok(run.calls['Millbrook Goods'].freight >= 2, JSON.stringify(run.calls));
});
