import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, pose, DEFAULT_LAYOUT } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';
import { planFleet } from '../src/fleet.js';
import { runWorld } from '../tools/run-world.mjs';
import { TWO_LINES } from './fixtures/two-lines.mjs';
import { THREE_LINES } from './fixtures/three-lines.mjs';
import { PARK_LINE } from './fixtures/park-line.mjs';

const fleet = layout => planFleet(layout, new URLSearchParams(), 1000);

test('the two-lines fixture closes', () => {
  const net = compile(TWO_LINES);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
  assert.deepEqual(fouling(net, pose), []);
});

test('the fouling check finds a line laid across another, and none on the default line', () => {
  assert.deepEqual(fouling(compile(DEFAULT_LAYOUT), pose), []);
  // A line that turns back across itself on the level: every end could join and it would still be wrong.
  const across = compile({ runs: [{ pieces: 'S16:start S16*30 R144R*8 S16*4 R144R*8 S16*10 R144R*8 S16*30' }], stops: [] });
  const found = fouling(across, pose);
  assert.ok(found.length > 0 && found.every(f => f.gapM < 3.4), JSON.stringify(found));
});

test('a line laid the other way round carries its own trains, passing those on the first', async () => {
  const s = n => `S16*${n}`;
  const layout = { runs: [
    { pieces: `S16:start ${s(60)} S16:station ${s(138)} R144R*8 ${s(40)} R144R*8 ${s(200)} R144R*8 ${s(40)} R144R*8` },
    { at: [1600, 32, 180], pieces: `S16:up ${s(99)} R176L*8 ${s(40)} R176L*8 ${s(200)} R176L*8 ${s(40)} R176L*8 ${s(40)} S16:upStation ${s(59)}` },
  ], stops: [{ name: 'Down', type: 'station', serves: ['passenger'], at: 'station' }, { name: 'Up', type: 'station', serves: ['passenger'], at: 'upStation' }] };
  const net = compile(layout);
  assert.deepEqual([net.open.length, net.misses.length, fouling(net, pose).length], [0, 0, 0]);
  const train = (name, label, alongM) => ({ name, service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], label, alongM });
  const run = await runWorld({ layout, trains: [train('Down 1', 'start', 40), train('Up 1', 'up', 40), train('Up 2', 'up', 900)], seconds: 2000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.ok(run.calls.Down?.passenger >= 3 && run.calls.Up?.passenger >= 6, JSON.stringify(run.calls));
});

test('a train facing against the way its line is laid runs and calls; two that meet head-on wait, and do not clash', async () => {
  const s = n => `S16*${n}`;
  const layout = { runs: [{ pieces: `S16:start ${s(60)} S16:station ${s(138)} R144R*8 ${s(40)} R144R*8 ${s(200)} R144R*8 ${s(40)} R144R*8` }],
    stops: [{ name: 'Station', type: 'station', serves: ['passenger'], at: 'station' }] };
  const train = (name, alongM, facing) => ({ name, service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], label: 'start', alongM, facing });
  const back = await runWorld({ layout, trains: [train('Back', 40, -1)], seconds: 1500 });
  assert.equal(back.clashes, 0);
  assert.ok(back.calls.Station?.passenger >= 4, JSON.stringify(back.calls));
  const both = await runWorld({ layout, trains: [train('Back', 40, -1), train('Forth', 400, 1)], seconds: 1500 });
  assert.equal(both.clashes, 0, both.clashed);
  assert.ok(both.ends.every(t => t.kmh === 0 && t.status === 'waiting at a red signal'), JSON.stringify(both.ends));
});

test('three lines: trains keep to the line going their way, and one left on the middle line takes the next turn on to it', async () => {
  const net = compile(THREE_LINES);
  assert.deepEqual([net.open.length, net.misses.length, fouling(net, pose).length], [0, 0, 0]);
  const train = (name, label, alongM, facing = 1) => ({ name, service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], label, alongM, facing });
  const both = await runWorld({ layout: THREE_LINES, trains: [train('Down 1', 'start', 40), train('Down 2', 'start', 900), train('Up 1', 'up', 40), train('Up 2', 'up', 900)], seconds: 2500 });
  assert.equal(both.clashes, 0, both.clashed);
  assert.ok(both.calls['Down platform'].passenger >= 10 && both.calls['Up platform'].passenger >= 10, JSON.stringify(both.calls));
  for (const way of Object.values(both.visited)) assert.ok(!way.some(x => /\.branch$/.test(x) || x === 'mid'), String(way));
  for (const [alongM, facing, out, platform] of [[30, 1, 'bOut.branch', 'down'], [1100, -1, 'dOut.branch', 'upStation']]) {
    const run = await runWorld({ layout: THREE_LINES, trains: [train('Down 1', 'start', 900), train('Up 1', 'up', 700), train('Left', 'mid', alongM, facing)], seconds: 2500 });
    assert.equal(run.clashes, 0, run.clashed);
    assert.ok(run.visited.Left.includes(out) && run.visited.Left.includes(platform), String(run.visited.Left));
    assert.ok(!run.visited.Left.some(x => ['aJoin.branch', 'cJoin.branch'].includes(x)), String(run.visited.Left));
  }
});

test('three lines: a train driven flat out takes the middle line from either side and keeps it; given back to the auto-driver it takes the next turn off', async () => {
  const train = (name, label, alongM, more = {}) => ({ name, service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], label, alongM, ...more });
  const flat = until => (t, s) => { t.auto = s >= until; if (!t.auto) { t.brake = 0; t.throttle = Math.abs(t.speed) < 30 ? 1 : 0.6; } };
  for (const [label, on, off, platform] of [['start', 'aJoin.branch', 'bOut.branch', 'down'], ['up', 'cJoin.branch', 'dOut.branch', 'upStation']]) {
    for (const until of [400, Infinity]) {
      const run = await runWorld({ layout: THREE_LINES, trains: [train('Driven', label, 40, { hand: flat(until) }), train('Down', 'start', 1500), train('Up', 'up', 1500)], seconds: 1500 });
      const way = run.visited.Driven;
      assert.equal(run.clashes, 0, run.clashed);
      assert.deepEqual(run.derailed, []);
      assert.ok(way.includes(on) && way.includes('mid'), String(way));
      assert.equal(way.includes(off) && way.includes(platform), until === 400, String(way));
    }
  }
});

test('a train the player backs stops short of the train behind, and both go on when it runs forward again', async () => {
  const train = (name, alongM, more = {}) => ({ name, service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak'], label: 'start', alongM, ...more });
  const back = until => (t, s) => { t.auto = s >= until; t.dir = t.auto ? 1 : -1; if (!t.auto) { t.brake = 0; t.throttle = 0.6; } };
  const held = await runWorld({ layout: THREE_LINES, trains: [train('Backed', 900, { hand: back(Infinity) }), train('Behind', 100), train('Third', 2200)], seconds: 900 });
  assert.equal(held.clashes, 0, held.clashed);
  assert.deepEqual(held.ends.slice(0, 2).map(e => [e.kmh, e.blocker]), [[0, 'Behind'], [0, 'Backed']]);
  assert.ok(held.ends[0].s < 0, 'it went back a long way first');
  const freed = await runWorld({ layout: THREE_LINES, trains: [train('Backed', 900, { hand: back(300) }), train('Behind', 100), train('Third', 2200)], seconds: 1500 });
  assert.equal(freed.clashes, 0, freed.clashed);
  assert.ok(freed.calls['Down platform'].passenger >= 9 && freed.ends.every(e => e.s > 5000), JSON.stringify(freed));
});

test('an engine that waits: it stands until taken, backs out when the line is clear, and left alone goes home and waits again', async () => {
  const net = compile(PARK_LINE);
  assert.deepEqual([net.open.length, net.misses.length, fouling(net, pose).length], [0, 0, 0]);
  const left = await runWorld({ layout: PARK_LINE, trains: planFleet(PARK_LINE, new URLSearchParams(), 2000), seconds: 1200 });
  assert.equal(left.clashes, 0, left.clashed);
  assert.deepEqual([left.ends[1].s, left.ends[1].status], [0, 'waiting to be taken out']);
  assert.deepEqual(left.visited.Waiting, ['park']);
  assert.ok(left.calls.Station.passenger >= 6, `the points are not held against the passenger train: ${left.calls.Station.passenger} calls`);
  // Taken at 60 s: backed out on to the line, then forward round it; left to itself at 400 s.
  const plan = planFleet(PARK_LINE, new URLSearchParams(), 2000);
  let wasHeld = false;
  plan[1].hand = (t, s) => {
    if (s < 60) return;
    t.auto = s >= 400;
    if (t.auto) return;
    t.brake = 0;
    wasHeld ||= t.status === 'held: a train behind';
    if (!t.out && t.s > -150) { t.dir = -1; t.throttle = 0.5; } else { t.out = true; t.dir = 1; t.throttle = Math.abs(t.speed) < 20 ? 0.8 : 0.2; }
  };
  const run = await runWorld({ layout: PARK_LINE, trains: plan, seconds: 1500 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  assert.ok(wasHeld, 'it waited in the siding for the passenger train to pass');
  assert.deepEqual(run.visited.Waiting, ['park', 'parkIn.branch', 'start', 'parkIn.straight', 'station']);
  assert.deepEqual(run.calls['The park'], { park: 1 });
  assert.equal(run.ends[1].status, 'waiting to be taken out');
  assert.ok(run.ends[1].s > 2500, 'once round and home');
  assert.ok(run.calls.Station.passenger >= 8);
});

test('a turntable the player works turns the engine standing on it end for end', async () => {
  const plan = planFleet(PARK_LINE, new URLSearchParams(), 2000), seen = {};
  const at = (t, s) => { const p = t.frameAt(s).pos; return [p.x, p.z]; };
  plan[1].hand = (t, s) => {
    if (s < 60) return;
    if (s < 400) {                                   // out and round, as in the test above
      t.auto = false; t.brake = 0;
      if (!t.out && t.s > -150) { t.dir = -1; t.throttle = 0.5; } else { t.out = true; t.dir = 1; t.throttle = Math.abs(t.speed) < 20 ? 0.8 : 0.2; }
    } else if (!seen.home) {                         // home by itself: it stands on the table, head to the buffers
      t.auto = true;
      if (!t.parked) return;
      Object.assign(seen, { home: true, moving: t.turnTable.call({ ...t, speed: 3, onTable: () => true }), table: !!t.onTable(), front: at(t, t.s), mid: at(t, t.s - t.length / 2), why: t.turnTable() });
    } else if (t.turning) seen.turned = (seen.turned || 0) + 1;
    else if (!seen.after) Object.assign(seen, { after: at(t, t.s), midAfter: at(t, t.s - t.length / 2), still: !!t.onTable(), from: s });
    else if (s < seen.from + 25) { t.auto = false; t.dir = 1; t.brake = 0; t.throttle = 0.5; seen.ran = t.s; seen.away = at(t, t.s); }
    else { t.throttle = 0; t.brake = 1; }
  };
  const run = await runWorld({ layout: PARK_LINE, trains: plan, seconds: 1500 });
  const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual([seen.table, seen.why, seen.still], [true, '', true]);
  assert.match(seen.moving, /stop before/);
  assert.ok(seen.turned > 100, 'it takes its time');
  // Half a turn about the table's middle: every point of the train goes to the far side of it.
  const sum = (a, b) => [a[0] + b[0], a[1] + b[1]];
  assert.ok(far(seen.mid, seen.midAfter) < 1, 'its middle stays near the middle of the table');
  assert.ok(far(sum(seen.front, seen.after), sum(seen.mid, seen.midAfter)) < 0.05, 'front and middle turned about one point');
  assert.ok(far(seen.front, seen.after) > 15, 'its front is at the other end');
  assert.ok(seen.ran > 20 && far(seen.away, seen.mid) > far(seen.after, seen.mid) + 15, 'and forward is now out of the siding');
  assert.deepEqual(run.derailed, []);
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

test('a stop on raised level track is called at like any other, and one on a gradient is refused', async () => {
  const run = await runWorld({ layout: TWO_LINES, trains: fleet(TWO_LINES), seconds: 4000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.ok(run.calls.Top?.ore >= 3, JSON.stringify(run.calls));
  const runs = TWO_LINES.runs.map(r => ({ ...r, pieces: r.pieces.replace('S16*70^26', 'S16*35^13 S16^13.4:slope S16*34^26') }));
  const sloping = { ...TWO_LINES, runs, stops: [...TWO_LINES.stops, { name: 'Slope', type: 'depot', serves: ['ore'], at: 'slope' }] };
  await assert.rejects(runWorld({ layout: sloping, trains: fleet(sloping), seconds: 10 }), /"Slope" stands on a gradient/);
});

test('the viaduct leaves a raised stop to carry its own rails', async () => {
  const { buildTrack } = await import('../src/world.js');
  const { buildViaduct } = await import('../src/viaduct.js');
  const track = buildTrack(TWO_LINES), plain = buildTrack({ ...TWO_LINES, stops: [] });
  const span = g => { let n = 0; g.traverse(o => { if (o.isMesh) n += o.geometry.getAttribute('position').count; }); return n; };
  assert.ok(span(buildViaduct(track)) < span(buildViaduct(plain)), 'less is built where the stop stands');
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
