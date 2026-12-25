import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, DEFAULT_LAYOUT } from '../src/layout.js';
import { planFleet } from '../src/fleet.js';
import { runWorld } from '../tools/run-world.mjs';
import { TWO_LINES } from './fixtures/two-lines.mjs';

const fleet = layout => planFleet(layout, new URLSearchParams(), 1000);

test('the two-lines fixture closes', () => {
  const net = compile(TWO_LINES);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
});

test('each service keeps to its own lines and calls at its own stops', async () => {
  const run = await runWorld({ layout: TWO_LINES, trains: fleet(TWO_LINES), seconds: 4000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  assert.ok(run.calls['Pit Ore']?.ore >= 3, JSON.stringify(run.calls));
  assert.ok(run.calls['Pit Coal']?.coal >= 3, JSON.stringify(run.calls));
  assert.ok(run.calls.Station?.passenger >= 3, JSON.stringify(run.calls));
  // Ore and coal go over the line of their own every time, and stay on the outer line where points lead off it.
  for (const name of ['Ore', 'Coal']) {
    assert.ok(run.visited[name].includes('top'), `${name}: ${run.visited[name]}`);
    assert.ok(!run.visited[name].includes('upIn.straight'), `${name}: ${run.visited[name]}`);
    assert.ok(run.visited[name].includes('back.straight') && !run.visited[name].includes('back.branch'), `${name}: ${run.visited[name]}`);
    assert.ok(!run.visited[name].includes('station'), `${name}: ${run.visited[name]}`);
  }
  assert.ok(!run.visited.Passenger.some(x => ['top', 'pitOre', 'xIn.branch'].includes(x)), `${run.visited.Passenger}`);
});

test('a high line listed with no service of its own is taken by nobody', async () => {
  const plain = { ...TWO_LINES, high: [] };
  const run = await runWorld({ layout: plain, trains: fleet(plain), seconds: 2500 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.ok(!run.visited.Coal.includes('top'), `${run.visited.Coal}`);
});

test('the default line still sends a goods train over the high line every other call', async () => {
  const trains = [{ name: 'Goods', service: 'freight', locos: ['train-loco-garratt'], rake: ['train-wagon-van', 'train-wagon-open'], label: 'start', alongM: 60 }];
  const run = await runWorld({ layout: DEFAULT_LAYOUT, trains, seconds: 3000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.ok(run.visited.Goods.includes('highIn.branch') && run.visited.Goods.includes('highIn.straight'), `${run.visited.Goods}`);
});
