// A world grown from a seed (src/grow.js): the longer line must close, the same seed must
// always give the same world, and what is added must stand clear of the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, lapOf, DEFAULT_LAYOUT } from '../src/layout.js';
import { grow, stream } from '../src/grow.js';

const home = compile(DEFAULT_LAYOUT);
const SEEDS = ['1', '2', '3', 'ashby', 'a longer seed with spaces', '20261225'];

test('the same seed gives the same numbers', () => {
  const a = stream('vale'), b = stream('vale'), c = stream('dale');
  const first = [a(), a(), a()];
  assert.deepEqual(first, [b(), b(), b()]);
  assert.notDeepEqual(first, [c(), c(), c()]);
  assert.ok(first.every(x => x >= 0 && x < 1));
});

test('a layout that names no places to grow from is left alone', () => {
  const { grow: _, ...fixed } = DEFAULT_LAYOUT;
  const scene = { layout: fixed };
  const warn = console.warn; console.warn = () => {};
  try { assert.equal(grow(scene, { seed: 1 }), scene); } finally { console.warn = warn; }
});

for (const seed of SEEDS) {
  test(`seed "${seed}": the longer line closes and is the same every time`, () => {
    const w = grow({ layout: DEFAULT_LAYOUT }, { seed }), net = compile(w.layout);
    assert.equal(net.open.length, 0, 'no end is left open');
    assert.equal(net.misses.length, 0, 'no ends nearly meet');
    assert.deepEqual(grow({ layout: DEFAULT_LAYOUT }, { seed }).layout, w.layout);
    assert.ok(lapOf(net) > lapOf(home) + 2 * 420 * 16 * net.scale - 1, 'once round is longer by at least the two new stretches');
    // Everything the old layout had is still there.
    assert.equal(net.switches.length, home.switches.length + 4 * w.grown.depots.length, 'only a goods depot brings points: four each');
    for (const label of Object.keys(home.labels)) assert.ok(net.labels[label], `${label} is kept`);
    assert.equal(w.layout.grow, undefined, 'a grown layout is not grown again');
    // The land is big enough for the line, with room to spare.
    for (const seg of net.segments) assert.ok(Math.abs(seg.x) < w.sizeM[0] / 2 - 500 && Math.abs(seg.y) < w.sizeM[1] / 2 - 500);
  });

  test(`seed "${seed}": halts stand on long plain straights, hills over plain track, woods and water clear of the line`, () => {
    const w = grow({ layout: DEFAULT_LAYOUT }, { seed }), net = compile(w.layout);
    const fresh = w.layout.stops.slice(DEFAULT_LAYOUT.stops.length);
    assert.ok(fresh.length >= 1, 'at least one halt');
    assert.equal(new Set(w.layout.stops.map(s => s.name)).size, w.layout.stops.length, 'no two stops share a name');
    const straightFor = (label, m) => {          // is the line straight and plain this far both ways from a label?
      for (const dir of [1, -1]) {
        let seg = net.labels[label].at.seg, left = m;
        while (left > 0) {
          if (seg.k !== 0 || seg.sw) return false;
          left -= seg.len;
          seg = seg.ends[dir > 0 ? 1 : 0][0]?.seg;
          if (!seg) return false;
        }
      }
      return true;
    };
    for (const stop of fresh) assert.ok(straightFor(stop.at, 90), `${stop.name} is on 180 m of plain straight`);
    for (const hill of w.terrain.hills) assert.ok(straightFor(hill.near, 100), 'a hill stands over plain straight track');
    const nearest = ([x, y]) => Math.min(...net.segments.map(seg => Math.hypot(seg.x - x, seg.y - y)));
    for (const wood of w.terrain.forests) assert.ok(nearest(wood.at) > wood.radiusM * 1.2 + 40, 'a wood keeps its edge 40 m from the line');
    for (const lake of w.terrain.lakes) assert.ok(nearest(lake.at) > lake.radiusM * 1.3 + 30, 'a lake keeps clear of the line');
  });
}

test('rivers cross the line once, on plain straight track, and keep clear of the rest', () => {
  let rivers = 0;
  for (const seed of [1, 2, 3, 4]) {
    const w = grow({ layout: DEFAULT_LAYOUT }, { seed }), net = compile(w.layout);
    for (const river of w.terrain.rivers) {
      rivers++;
      const [cx, cy] = river.crosses.split(',').map(Number);
      for (const [x, y] of river.points) {
        if (Math.hypot(x - cx, y - cy) < 95) continue;              // the crossing itself
        for (const seg of net.segments) assert.ok(Math.hypot(seg.x - x, seg.y - y) > 60, 'a river keeps away from track it does not cross');
      }
      const under = net.segments.filter(seg => Math.hypot(seg.x - cx, seg.y - cy) < 40);
      assert.ok(under.length >= 2 && under.every(seg => seg.k === 0 && !seg.sw), 'it crosses plain straight track');
    }
    assert.deepEqual(grow({ layout: DEFAULT_LAYOUT }, { seed }).terrain, w.terrain, 'the same every time');
  }
  assert.ok(rivers >= 2, 'most worlds have a river');
});

test('a goods depot is a loop on the outer line that goods trains are sent back from', () => {
  const w = grow({ layout: DEFAULT_LAYOUT }, { seed: 3 }), net = compile(w.layout);
  assert.ok(w.grown.depots.length >= 1);
  const depot = w.layout.stops.find(s => s.type === 'depot' && !DEFAULT_LAYOUT.stops.includes(s));
  assert.deepEqual(depot.serves, ['freight']);
  assert.ok(net.labels[depot.at] && w.layout.rejoin.includes(`${depot.at}Leave`));
});

test('a kit gives the new land a patch of dry country, away from the old', () => {
  const kit = { country: 'dry', ground: ['#d6b37f', '#ba8d62'], props: [{ node: 'rock' }, { node: 'hut' }],
    scatter: [{ props: ['rock'], perKm2: 100 }], hamlet: { houses: ['hut'], landmark: ['hut'], yard: ['hut'], small: ['rock'] } };
  const scene = { layout: DEFAULT_LAYOUT, props: [{ node: 'oak' }], scatter: [{ props: ['oak'], count: 100 }] };
  const w = grow(scene, { seed: 1, kits: [kit] });
  assert.equal(w.terrain.countries.length, 1);
  const [c] = w.terrain.countries, home = compile(DEFAULT_LAYOUT);
  assert.equal(c.kind, 'dry');
  assert.ok(w.props.some(p => p.node === 'rock'), 'the kit\'s props join the scene\'s');
  const rule = w.scatter.find(s => s.on === 'dry');
  assert.equal(rule.count, Math.round(100 * Math.PI * c.radiusM ** 2 / 1e6), 'copies by the square kilometre');
  assert.equal(grow(scene, { seed: 1 }).terrain.countries.length, 0, 'no kit, no other country');
  assert.equal(grow({ layout: DEFAULT_LAYOUT }, { seed: 1, kits: [kit] }).terrain.countries.length, 0, 'nor without a scene to stand props in');
  void home;
});

test('how much longer can be asked for', () => {
  const short = compile(grow({ layout: DEFAULT_LAYOUT }, { seed: 5, pieces: 200 }).layout);
  const long = compile(grow({ layout: DEFAULT_LAYOUT }, { seed: 5, pieces: 900 }).layout);
  assert.equal(long.open.length + long.misses.length + short.open.length + short.misses.length, 0);
  assert.ok(lapOf(long) > lapOf(short) + 1400 * 16 * long.scale * 0.99);
});
