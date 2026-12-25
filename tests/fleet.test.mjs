// Which trains run (src/fleet.js): the engine's own list, or the ones a layout names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planFleet } from '../src/fleet.js';
import { DEFAULT_LAYOUT } from '../src/layout.js';

const LAP = 3474;
const plan = (query = '', layout = DEFAULT_LAYOUT) => planFleet(layout, new URLSearchParams(query), LAP);

test('a number of trains that is not a number means all of a layout\'s own', () => {
  const layout = { trains: [1, 2, 3].map(i => ({ name: 'T' + i, service: 'ore', locos: ['train-loco-saddle'], rake: [], at: 'start' })) };
  assert.equal(planFleet(layout, new URLSearchParams('trains=abc'), 1000).length, 3);
  assert.equal(planFleet(layout, new URLSearchParams('trains=abc&loco=train-loco-pacific'), 1000)[0].locos[0], 'train-loco-pacific');
});

test('the default line: a passenger train and a works train', () => {
  const fleet = plan();
  assert.equal(fleet.length, 2);
  assert.equal(fleet[0].service, 'passenger');
  assert.equal(fleet[0].locos[0], 'train-loco-pacific');
  assert.deepEqual(fleet[0].rake, Array(4).fill('train-coach-teak'));
  assert.equal(fleet[1].name, 'Works train');
  assert.deepEqual(fleet.map(t => t.label), ['start', 'start']);
  assert.deepEqual(fleet.map(t => t.alongM), [60, 60 + LAP * 0.93 / 2]);
});

test('the default line: the URL describes the first train and how many there are', () => {
  assert.equal(plan('service=freight')[0].service, 'freight');
  assert.equal(plan('world=1').length, 4);
  assert.equal(plan('trains=1').length, 1);
  assert.equal(plan('trains=0').length, 1);
  // The spare pacific with coaches is left out when the first train is just that.
  assert.equal(plan('trains=99').length, 7);
  assert.equal(plan('trains=99&service=freight').length, 8);
  assert.equal(plan('trains=99&loco=train-loco-saddle').length, 8);
  const [first] = plan('loco=train-loco-saddle&consist=a,b&s=500');
  assert.deepEqual(first.locos, ['train-loco-saddle', 'train-loco-pacific', 'train-br01']);
  assert.deepEqual(first.rake, ['a', 'b']);
  assert.equal(first.alongM, 500);
  assert.deepEqual(plan('coach=c&n=2')[0].rake, ['c', 'c']);
});

const NAMED = { trains: [
  { name: 'Ore', service: 'ore', locos: ['train-loco-garratt', 'train-loco-pacific'], rake: ['hopper', 'hopper'], at: 'mine', alongM: 40 },
  { name: 'Slag', service: 'slag', locos: ['train-loco-saddle'], rake: ['pot'], at: 'bank' },
  { name: 'Town', service: 'passenger', locos: ['train-loco-pacific'], rake: ['coach'], at: 'start', alongM: 900 },
] };

test('a layout that names its trains gets those, in order', () => {
  const fleet = plan('', NAMED);
  assert.deepEqual(fleet.map(t => t.name), ['Ore', 'Slag', 'Town']);
  assert.deepEqual(fleet[0], { name: 'Ore', service: 'ore', locos: ['train-loco-garratt', 'train-loco-pacific'], rake: ['hopper', 'hopper'], label: 'mine', alongM: 40 });
  assert.equal(fleet[1].alongM, 0);
  assert.deepEqual(plan('trains=1', NAMED), fleet.slice(0, 1));
  assert.deepEqual(plan('trains=0', NAMED), fleet.slice(0, 1));
  assert.deepEqual(plan('trains=99', NAMED), fleet);
});

test('the URL changes only the first of a layout\'s trains, and only what it gives', () => {
  const plain = plan('', NAMED);
  const saddle = plan('loco=train-loco-saddle', NAMED);
  assert.equal(saddle[0].locos[0], 'train-loco-saddle');
  assert.deepEqual({ ...saddle[0], locos: plain[0].locos }, plain[0]);
  assert.deepEqual(saddle.slice(1), plain.slice(1));
  const freight = plan('service=freight', NAMED);
  assert.deepEqual(freight[0], { ...plain[0], service: 'freight' });
  assert.deepEqual(freight.slice(1), plain.slice(1));
  assert.deepEqual(plan('consist=a,b', NAMED)[0], { ...plain[0], rake: ['a', 'b'] });
  assert.equal(NAMED.trains[0].service, 'ore', 'the layout itself is not changed');
});
