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
  // Every stop a train calls at has a pack that is there, and a raised one is as long as the gap left for it.
  for (const st of layout.stops.filter(st => !['yard'].includes(st.type) && st.at !== 'craneRoad')) {
    assert.ok(st.id, `${st.at} has no pack`);
    const pack = JSON.parse(fs.readFileSync(new URL(`../packs/${st.id}/manifest.json`, import.meta.url), 'utf8')).stop;
    if (st.lengthM) assert.equal(pack.lengthM, st.lengthM, st.at);
  }
  for (const label of ['oreBunkers', 'coalBunker']) { const seg = locate(net, label, 0).seg; assert.ok(seg.h0 >= 7.4 && seg.h0 === seg.h1, `${label} is ${seg.h0} m up`); }
  assert.equal(layout.grow, undefined);
});

test('the line is not square: its sides run at six headings, none along the compass but the yard side', () => {
  const net = compile(layout), long = {};
  for (const g of net.segments) if (g.piece === 'S16' && !g.yard) { const k = Math.round((((g.th * 180 / Math.PI) % 180) + 180) % 180 * 4) / 4; long[k] = (long[k] || 0) + g.len; }
  const headings = Object.entries(long).filter(([, m]) => m > 300).map(([k]) => Number(k)).sort((a, b) => a - b);
  assert.ok(headings.length >= 5, headings.join());
  const square = Object.entries(long).filter(([k]) => Number(k) % 90 === 0).reduce((s, [, m]) => s + m, 0), all = Object.values(long).reduce((s, m) => s + m, 0);
  assert.ok(square / all < 0.25, `${(square / all * 100).toFixed(0)}% of the straight track runs along the compass`);
});

test('asked to grow, the district stays as it is', async () => {
  const { grow } = await import('../src/grow.js');
  const warn = console.warn, log = console.log; console.warn = console.log = () => {};
  try { assert.equal(grow(scene, { seed: '5', pieces: 420 }).grown, undefined); } finally { console.warn = warn; console.log = log; }
});

test('the river crosses plain level straight track four times, square on, and keeps 75 m from the rest', () => {
  const net = compile(layout), river = scene.terrain.rivers[0].points;
  const near = net.segments.filter(g => river.some(p => Math.hypot(p[0] - g.x, p[1] - g.y) < 75));
  assert.ok(near.every(g => /^(S16|SX\d+)$/.test(g.piece) && !g.h0 && !g.h1 && !g.sw && !g.yard), 'only plain level straights near the river');
  // Four crossings (the running lines twice, the slag line out and back): the pieces near it lie
  // along straights at three headings (the slag line's two are parallel), a fair number on each.
  const by = {};
  for (const g of near) { const k = Math.round(((g.th * 180 / Math.PI) % 180 + 180) % 180 * 4) / 4; (by[k] ||= []).push(g); }   // (to a quarter of a degree: two of the headings are at a half)
  assert.equal(Object.keys(by).length, 3, Object.keys(by).join());
  for (const group of Object.values(by)) assert.ok(group.length >= 20, `${group.length}`);
  // And it crosses each square on: the river there runs at right angles to the track.
  for (const label of ['eastBridge', 'southBridge', 'slagSouth', 'slagNorth']) {
    const seg = net.labels[label].at.seg, i = river.reduce((best, p, j) => (Math.hypot(p[0] - seg.x, p[1] - seg.y) < Math.hypot(river[best][0] - seg.x, river[best][1] - seg.y) ? j : best), 0);
    const flow = Math.atan2(river[i + 1][1] - river[i - 1][1], river[i + 1][0] - river[i - 1][0]);
    assert.ok(Math.abs(Math.cos(flow - seg.th)) < 0.05, `the river crosses ${label} at a slant`);
  }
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

test('a train sent by hand over the high line, one round the works and one up the slag line come back to the outer line', async () => {
  const trains = [{ name: 'Visitor', service: 'passenger', locos: ['train-loco-pacific'], rake: ['train-coach-teak', 'train-coach-teak'], label: 'start', alongM: 30 }];
  const ways = [
    [{ highIn: 'branch' }, ['coalBunker', 'oreBunkers', 'highOut.branch', 'wharfIn.straight']],
    [{ highIn: 'straight', worksIn: 'branch', circuitOut: 'branch' }, ['circuitJoin.branch', 'slagRoad', 'circuitOut.branch', 'worksOut.branch', 'highOut.straight']],
    [{ highIn: 'straight', slagIn: 'branch' }, ['slagBank', 'slagBack.branch', 'steelShop', 'circuitJoin.straight']],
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
