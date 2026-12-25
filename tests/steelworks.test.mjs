// The steelworks district (packs/scene-steelworks): the line closes, every place is there, and
// all its trains run for 8,000 seconds without two of them on one piece of track.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { compile, locate, pose } from '../src/layout.js';
import { fouling } from '../tools/scene-layout.mjs';
import { planFleet } from '../src/fleet.js';
import { runWorld } from '../tools/run-world.mjs';

const scene = JSON.parse(fs.readFileSync(new URL('../packs/scene-steelworks/manifest.json', import.meta.url), 'utf8')).scene;
const layout = scene.layout;
const PLACES = {
  oreMine: ['ore'], coalMine: ['coal'], oreBunkers: ['ore'], coalBunker: ['coal'], powerStage: ['coal'],
  castHouse: ['hot', 'slag'], steelShop: ['hot'], slagBank: ['slag'], mills: ['steel'], wharf: ['steel'],
  exchange: ['trip'], town: ['passenger'], halt: ['passenger'], craneRoad: ['breakdown'],
};

test('the district closes and has every place', () => {
  const net = compile(layout);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
  assert.deepEqual(fouling(net, pose), [], 'no track lies across another on the level');
  // The outer line is 16 studs outside the main line on all four sides.
  const main = Object.fromEntries(['start', 'eastBridge', 'southBridge'].map(l => [l, net.labels[l].at.seg]));
  const beside = seg => net.segments.filter(g => g !== seg && !g.sw && g.piece === 'S16' && Math.abs(Math.hypot(g.x - seg.x, g.y - seg.y) - 16 * 0.287) < 0.02).length;
  for (const [label, seg] of Object.entries(main)) assert.ok(beside(seg) >= 1, `no outer line 16 studs from ${label}`);
  for (const [label, serves] of Object.entries(PLACES)) {
    assert.ok(net.labels[label], `no piece called ${label}`);
    const stop = layout.stops.find(st => st.at === label);
    assert.deepEqual(stop?.serves, serves, label);
  }
  // Only the town has its building yet: the rest are the engine's stand-ins.
  assert.deepEqual(layout.stops.filter(st => st.id).map(st => st.at), ['town']);
  for (const label of ['oreBunkers', 'coalBunker']) { const seg = locate(net, label, 0).seg; assert.ok(seg.h0 >= 7.4 && seg.h0 === seg.h1, `${label} is ${seg.h0} m up`); }
  assert.equal(layout.grow, undefined);
});

test('asked to grow, the district stays as it is', async () => {
  const { grow } = await import('../src/grow.js');
  const warn = console.warn, log = console.log; console.warn = console.log = () => {};
  try { assert.equal(grow(scene, { seed: '5', pieces: 420 }).grown, undefined); } finally { console.warn = warn; console.log = log; }
});

test('the river crosses plain level straight track twice and keeps 75 m from the rest', () => {
  const net = compile(layout), river = scene.terrain.rivers[0].points;
  const near = net.segments.filter(g => river.some(p => Math.hypot(p[0] - g.x, p[1] - g.y) < 75));
  assert.ok(near.every(g => g.piece === 'S16' && !g.h0 && !g.h1 && !g.sw && !g.yard), 'only plain level straights near the river');
  // Two crossings: the pieces near it lie along two lines, one running north and south, one east and west.
  const ns = near.filter(g => Math.abs(Math.cos(g.th)) < 0.1), ew = near.filter(g => Math.abs(Math.sin(g.th)) < 0.1);
  assert.ok(ns.length >= 20 && ew.length >= 20 && ns.length + ew.length === near.length, `${ns.length} and ${ew.length} of ${near.length}`);
  for (let i = 1; i < river.length; i++) assert.ok(Math.hypot(river[i][0] - river[i - 1][0], river[i][1] - river[i - 1][1]) < 45, 'river points about 30 m apart');
});

test('all eight trains run 8,000 seconds: no clash, nothing off the rails, every service at every stop of its own', async () => {
  const trains = planFleet(layout, new URLSearchParams(), 9000);
  assert.equal(trains.length, 8);
  assert.deepEqual([...new Set(trains.map(t => t.service))].sort(), ['coal', 'hot', 'ore', 'passenger', 'slag', 'steel']);
  const run = await runWorld({ layout, trains: trains.map((t, i) => ({ ...t, name: `${t.name} ${i}` })), seconds: 8000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  for (const stop of layout.stops) for (const service of stop.serves) {
    if (service === 'breakdown') continue;                    // the crane is not in a headless run
    assert.ok(run.calls[stop.name]?.[service] >= 2, `${service} at ${stop.name}: ${JSON.stringify(run.calls[stop.name])}`);
  }
});

test('a train sent by hand over the high line, and one sent round the works, come back to the outer line', async () => {
  const trains = [{ name: 'Visitor', service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak', 'train-coach-teak'], label: 'start', alongM: 30 }];
  const ways = [
    [{ highIn: 'branch' }, ['coalBunker', 'oreBunkers', 'highOut.branch', 'wharfIn.straight']],
    [{ highIn: 'straight', worksIn: 'branch', circuitOut: 'branch' }, ['circuitJoin.branch', 'slagBank', 'circuitOut.branch', 'worksOut.branch', 'highOut.straight']],
  ];
  for (const [set, marks] of ways) {
    const run = await runWorld({ layout, trains, seconds: 4000, points: { crossIn: 'branch', fastLeave: 'straight', ...set } });
    assert.equal(run.clashes, 0);
    assert.deepEqual(run.derailed, []);
    for (const mark of marks) assert.ok(run.visited.Visitor.includes(mark), `${mark} not in ${run.visited.Visitor}`);
  }
});

test('a freight train, which no stop here serves, runs round calling nowhere', async () => {
  const trains = planFleet(layout, new URLSearchParams('service=freight&trains=1'), 9000);
  assert.equal(trains[0].service, 'freight');
  const run = await runWorld({ layout, trains, seconds: 1500 });
  assert.equal(run.clashes, 0);
  assert.deepEqual(run.derailed, []);
  assert.deepEqual(run.calls, {});
  assert.ok(run.visited[trains[0].name || 'undefined']?.includes('eastBridge') || Object.values(run.visited)[0].includes('eastBridge'), 'it got round to the east side');
});
