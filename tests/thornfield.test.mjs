// The third world's line (generators/thornfield-line.mjs): twelve sides at odd headings, three
// lines abreast. It closes, nothing fouls, trains run both ways without meeting, and a train
// under the player's hand takes the middle line from either side and leaves it again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, pose, STUD_M } from '../src/layout.js';
import { TABLE_R, FAN, shedDef, shedPlace, shedRoads } from '../src/shed.js';
import { fouling } from '../tools/scene-layout.mjs';
import { planFleet } from '../src/fleet.js';
import { runWorld } from '../tools/run-world.mjs';
import { layout, HEADING, NAMES } from '../generators/thornfield-line.mjs';

const fleet = () => planFleet(layout, new URLSearchParams(), 7400);

test('twelve sides, no two square to each other, and three lines that close', () => {
  assert.equal(NAMES.length, 12);
  const turns = NAMES.map((n, i) => HEADING[n] - (i === 11 ? -360 : HEADING[NAMES[i + 1]]));
  assert.ok(turns.every(t => t > 0 && t < 90 && t % 11.25 === 0), String(turns));
  assert.ok(NAMES.filter(n => HEADING[n] % 90 === 0).length <= 2, 'few sides square to the compass');
  const net = compile(layout);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
  assert.deepEqual(fouling(net, pose), [], 'no track lies across another on the level');
  // Beside the start: the middle line 16 studs out and the up line 32, laid the other way.
  const start = net.labels.start.at.seg, U = 0.287;
  const abeam = g => Math.abs((g.x - start.x) * Math.cos(start.th) + (g.y - start.y) * Math.sin(start.th)) < 0.02 || Math.abs(Math.abs((g.x - start.x) * Math.cos(start.th) + (g.y - start.y) * Math.sin(start.th)) - 16 * U) < 0.02;
  const at = d => net.segments.filter(g => g !== start && g.piece === 'S16' && Math.abs(Math.abs((g.x - start.x) * Math.sin(start.th) - (g.y - start.y) * Math.cos(start.th)) - d * U) < 0.02 && abeam(g));
  assert.ok(at(16).length && at(16).every(g => Math.abs(Math.cos(g.th - start.th) - 1) < 1e-9), 'the middle line is laid the same way');
  assert.ok(at(32).length && at(32).every(g => Math.abs(Math.cos(g.th - start.th) + 1) < 1e-9), 'the up line is laid the other way');
  for (const st of layout.stops) assert.ok(net.labels[st.at], st.at);
});

test('trains run both ways for 5,000 s, call at both stations and keep off the middle line', async () => {
  const run = await runWorld({ layout, trains: fleet(), seconds: 5000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  assert.ok(run.calls['Ashby Vale'].passenger >= 20 && run.calls.Thornfield.passenger >= 20, JSON.stringify(run.calls));
  // Goods go round by the south line, the high line, the up line and the flyover, and one round
  // in three by the north line, the down line and the chord.
  assert.ok(run.calls['Sedgeby Goods'].freight >= 10 && run.calls['Millbrook Goods'].freight >= 7, JSON.stringify(run.calls));
  for (const way of ['flyIn.branch', 'flyJoin.branch', 'lowOut.straight', 'highJoin.branch', 'millIn.branch', 'northOut.branch', 'northJoin.branch', 'chordIn.branch']) assert.ok(run.visited.Goods.includes(way), way);
  for (const [name, way] of Object.entries(run.visited)) if (name !== 'Goods') assert.ok(!way.some(x => /^(chordIn|flyIn|millIn|northOut|westOut)\.branch$/.test(x)), String(way));
  const turnouts = new Set([...layout.fast, ...layout.rejoin, ...layout.trail].filter(x => !['northJoin', 'westJoin', 'southJoin', 'southMerge', 'ashbyMeet'].includes(x)));   // (the north line comes in by their branches; the down line's trains reach Ashby Vale's platform road by `ashbyMeet`)
  for (const way of Object.values(run.visited)) assert.ok(!way.some(x => x.endsWith('.branch') && turnouts.has(x.split('.')[0])), String(way));
});

test('driven flat out from either line a train takes the middle line; left alone it takes the next turn off and calls again', async () => {
  const flat = (t, s) => { t.auto = s >= 700; if (!t.auto) { t.brake = 0; t.throttle = Math.abs(t.speed) < 32 ? 1 : 0.6; } };
  for (const who of [0, 1]) {
    const plan = fleet(); plan[who].hand = flat;
    const run = await runWorld({ layout, trains: plan, seconds: 2500 });
    const way = run.visited[plan[who].name].filter(x => x.endsWith('.branch'));
    assert.equal(run.clashes, 0, run.clashed);
    assert.deepEqual(run.derailed, []);
    const on = way.find(x => layout.fast.includes(x.split('.')[0])), off = way.find(x => layout.rejoin.includes(x.split('.')[0]));
    assert.ok(on && off && way.indexOf(on) < way.indexOf(off), String(way));
    assert.match(run.ends[who].status, /next: |non-stop|standing/);
  }
});

test('the yard books goods trains, and the engine in the park waits there', async () => {
  const run = await runWorld({ layout, trains: fleet(), seconds: 6000 });
  assert.equal(run.clashes, 0, run.clashed);
  assert.ok(run.calls['Sedgeby Yard']?.trip >= 2, JSON.stringify(run.calls));
  assert.deepEqual(run.visited['In the park'], ['park']);
  assert.equal(run.ends.find(e => e.name === 'In the park').status, 'waiting to be taken out');
});

test('the engine in the park, driven off forwards, is let on to the middle line; left to itself it goes home by the flyover and the level way out', async () => {
  const plan = fleet(), k = plan.findIndex(t => t.waits);
  plan[k].hand = (t, s) => { if (s < 100) return; t.auto = s >= 300;   // (given back before the way north: under the player's hand it is a light engine, and would be sent that way)
     if (!t.auto) { t.dir = 1; t.brake = 0; t.throttle = Math.abs(t.speed) < 22 ? 0.9 : 0.3; } };
  const run = await runWorld({ layout, trains: plan, seconds: 3000 });
  const way = run.visited['In the park'];
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  assert.deepEqual(way.slice(0, 4), ['park', 'parkIn.branch', 'fJoin.branch', 'fOut.branch'], 'out against the down line for 20 m, then on to the middle line');
  for (const x of ['flyIn.branch', 'flyJoin.branch', 'lowOut.branch', 'lowJoin.branch', 'start']) assert.ok(way.includes(x), `${x}: ${way}`);
  assert.deepEqual(run.calls['Thornfield Park'], { park: 1 });
  assert.equal(run.ends[k].status, 'waiting to be taken out');
});

test('the north line: a light engine leaves the south line beyond the shed, comes back up beside it past the yard, joins the down line west of Ashby Vale and comes round by the chord', async () => {
  const plan = [...fleet().filter(t => !t.waits), { name: 'Light', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'works', hand: t => { t.callsMade = 2; } }];   // (its third trip off shed: north, and east at the top)
  const run = await runWorld({ layout, trains: plan, seconds: 2500 });
  const way = run.visited.Light;
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  for (const x of ['northOut.branch', 'northIn.straight', 'northJoin.branch', 'chordIn.branch']) assert.ok(way.includes(x), `${x}: ${way}`);
  assert.ok(way.indexOf('northOut.branch') < way.indexOf('northJoin.branch') && way.indexOf('northJoin.branch') < way.indexOf('chordIn.branch'), String(way));
});

test('the yard is open at its south end: six roads, and a driven engine turns in from the north line', async () => {
  const net = compile(layout), yard = net.segments.filter(g => g.yard);
  for (const id of ['yardSouth', 'far1', 'far4', 'yardNE']) assert.ok(net.switches.find(x => x.id === id).yard, id);
  for (const id of ['northIn', 'yardRejoin', 'yardNorth']) assert.ok(!net.switches.find(x => x.id === id).yard, id);
  // A crossover from the north line into the yard's north-east corner, branch to branch; the
  // south end lies for the south line until a train comes through it, and says where each way leads.
  const leg = id => net.switches.find(x => x.id === id).legs.branch.at(-1);
  assert.ok(leg('yardNorth').ends.flat().some(c => c.seg.sw?.id === 'yardNE') || leg('yardNE').ends.flat().some(c => c.seg.sw?.id === 'yardNorth'), 'yardNorth and yardNE are joined');
  const south = net.switches.find(x => x.id === 'yardSouth');
  assert.equal(south.state, 'branch');
  assert.match(south.says.branch, /south line/);
  assert.ok(yard.length > 30);
  for (const id of ['yardFan', 'northIn']) assert.ok(layout.trail.includes(id), id);
  let seen = false, set = false;
  const light = { name: 'Light', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'works',
    hand: (t, s) => {
      t.auto = false;
      if (!set) { for (const sw of t.track.switches) if (sw.id === 'northOut' || sw.id === 'northIn') sw.mode = 'branch'; t.reroute(); set = true; }
      seen ||= t.path.some(e => e.seg.sw?.id === 'yardSouth' && t.s - t.length > e.s0);       // all of it in the headshunt
      t.dir = 1; t.throttle = seen || Math.abs(t.speed) > 9 ? 0 : 0.6; t.brake = seen ? 1 : 0; } };
  const run = await runWorld({ layout, trains: [light], seconds: 700 });
  const way = run.visited.Light;
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  for (const x of ['northOut.branch', 'northIn.branch', 'yardSouth.straight']) assert.ok(way.includes(x), `${x}: ${way}`);
  assert.ok(!way.includes('northJoin.branch'), String(way));
  assert.ok(seen, 'it came to a stand in the yard');
});

test('the way west: off the north line, over the south line on the level (one block with it), over the three lines and into the up line', async () => {
  const net = compile(layout);
  assert.equal(net.crossings.length, 1);
  const x = net.crossings[0], south = net.labels.crossSouth.at.seg, west = net.labels.crossWest.at.seg;
  const reach = from => { const seen = new Set([from]), todo = [from]; while (todo.length) for (const c of todo.pop().ends.flat()) if (!seen.has(c.seg) && !c.seg.sw) { seen.add(c.seg); todo.push(c.seg); } return seen; };
  const a = x.segs.filter(g => reach(south).has(g)), b = x.segs.filter(g => reach(west).has(g));
  assert.ok(a.length >= 2 && b.length >= 2 && a.length + b.length === x.segs.length, `${a.length} and ${b.length} of ${x.segs.length}`);
  assert.ok(x.segs.every(g => !g.sw && g.crossing === x));
  const plan = [...fleet().filter(t => !t.waits), { name: 'Light', service: 'light', locos: ['train-loco-saddle'], rake: [], label: 'works' }];
  const run = await runWorld({ layout, trains: plan, seconds: 3500 });
  const way = run.visited.Light;
  assert.equal(run.clashes, 0, run.clashed);
  assert.deepEqual(run.derailed, []);
  const order = ['northOut.branch', 'northIn.straight', 'westOut.branch', 'crossWest', 'westJoin.branch', 'flyIn.branch', 'flyJoin.branch', 'crossSouth'];
  for (const p of order) assert.ok(way.includes(p), `${p}: ${way}`);
  assert.ok(order.every((p, i) => !i || way.indexOf(order[i - 1]) < way.indexOf(p)), String(way));
});

test('the ways on to the north line at its south end: on the level from the down line, and over all three lines from the up line', async () => {
  for (const [label, points, way] of [['ashby', 'southIn', ['southIn.branch', 'southMerge.straight', 'southJoin.branch', 'northIn.straight']],
    ['thornfieldUp', 'southFly', ['southFly.branch', 'southMerge.branch', 'southJoin.branch', 'northIn.straight']]]) {
    let set = false;
    const light = { name: 'Light', service: 'light', locos: ['train-loco-saddle'], rake: [], label,
      hand: t => { if (!set) { t.track.switches.find(x => x.id === points).mode = 'branch'; t.reroute(); set = true; } } };
    const run = await runWorld({ layout, trains: [light], seconds: 1500 });
    assert.equal(run.clashes, 0, run.clashed);
    assert.deepEqual(run.derailed, []);
    const went = run.visited.Light;
    for (const p of way) assert.ok(went.includes(p), `${p}: ${went}`);
    assert.ok(way.every((p, i) => !i || went.indexOf(way[i - 1]) < went.indexOf(p)), String(went));
  }
});

test('commerce, industry and ruins: each big thing on level ground of its own, gates where paths go through hedges', async () => {
  const { readFileSync } = await import('node:fs');
  const scene = JSON.parse(readFileSync(new URL('../packs/scene-thornfield/manifest.json', import.meta.url))).scene;
  const net = compile(layout), spot = net.labels.foundry.at, on = pose(spot.seg, spot.d);
  // Three stand by plan coordinates; the foundry stands on the old line that runs through it.
  const big = scene.packs.map(p => p.onLine ? { ...p, at: [Math.round(on.x), Math.round(on.y)] } : p).filter(p => Array.isArray(p.at));
  assert.deepEqual(big.map(p => p.pack).sort(), ['plant-cotton-mill', 'plant-derelict-warehouses', 'plant-derelict-works', 'plant-market-street']);
  assert.deepEqual(scene.packs.filter(p => p.onLine).map(p => [p.pack, p.near]), [['plant-derelict-works', 'foundry']]);
  assert.ok(spot.seg.old, 'the foundry stands on disused track');
  for (const p of big) {
    const level = scene.terrain.towns.find(t => t.level && t.at?.[0] === p.at[0] && t.at?.[1] === p.at[1]);
    assert.ok(level && level.ground === 'none' && level.radiusM >= 50, `${p.pack} stands on level ground`);
    assert.ok(scene.terrain.towns.some(t => t.ground && t.ground !== 'none' && Math.hypot(t.at?.[0] - p.at[0], t.at?.[1] - p.at[1]) < 60), `${p.pack} has ground of its own`);
    assert.ok(scene.places.some(q => q.at[0] === p.at[0] && q.at[1] === p.at[1]), `${p.pack} is on the map`);
  }
  const names = new Set(scene.props.map(p => p.node));
  for (const list of [scene.gates.hedge, scene.gates.wall, [scene.gates.fill]]) for (const n of list) assert.ok(names.has(n), `${n} is a prop of the scene`);
  assert.ok(scene.place.filter(p => /^(ruin_|wagon_wreck|old_winch|scrap_heap)/.test(p.prop)).length >= 8);
});

test('the engine shed is a through shed with room round it', () => {
  const net = compile(layout), def = shedDef(layout.yard), at = shedPlace(net, def);
  assert.equal(at.through, true);
  assert.deepEqual([def.stalls, def.open, def.road, def.roofFrom, def.look], [11, 2, 130, 8, 'works']);
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
  assert.deepEqual(fouling(net, pose), []);
  // The two roads on and off shed: from each TTE piece back to the points it came from.
  const mine = new Set();
  for (const e of [at.arrive, at.depart]) for (let s = e.seg, end = 0; s && !s.sw;) { mine.add(s); const c = s.ends[end][0]; s = c?.seg; end = 1 - (c?.end ?? 0); }
  for (const s of mine) assert.equal(s.limit, 4.5);
  assert.deepEqual(net.segments.filter(s => s.limit && !mine.has(s)), [], 'the limit is on those two roads alone');
  // How far a place is from the building (the roofed roads' sector, from the doorways to the back
  // wall, 2.5 m beyond the roads' ends) and from an open road.
  const roads = shedRoads(def, at.out), roofed = roads.filter(r => r.roofed), open = roads.filter(r => !r.roofed);
  const r0 = TABLE_R + def.roofFrom, r1 = TABLE_R + def.road * STUD_M + 2.5, half = roofed.length * FAN / 2;
  const turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  const spoke = (r, off, a, b) => { const x = r * Math.cos(off), y = r * Math.sin(off); return Math.hypot(x - Math.max(a, Math.min(b, x)), y); };   // to a line out from the middle, from a to b
  const building = (r, th) => { const off = turn(th - at.out); return Math.abs(off) <= half ? Math.max(r0 - r, r - r1, 0) : spoke(r, Math.abs(off) - half, r0, r1); };
  let line = Infinity, wall = Infinity, outside = Infinity;
  for (const seg of net.segments) for (let i = 0, n = Math.ceil(seg.len); i <= n; i++) {
    const p = pose(seg, seg.len * i / n), r = Math.hypot(p.x - at.x, p.y - at.y), th = Math.atan2(p.y - at.y, p.x - at.x);
    if (!mine.has(seg)) line = Math.min(line, r);
    wall = Math.min(wall, building(r, th));
    for (const o of open) outside = Math.min(outside, spoke(r, turn(th - o.angle), TABLE_R, TABLE_R + o.len));
  }
  assert.ok(line >= 22, `a line ${line.toFixed(2)} m from the middle of the table`);
  assert.ok(wall >= 5.5, `track ${wall.toFixed(2)} m from the building`);
  assert.ok(outside >= 2.3, `track ${outside.toFixed(2)} m from an open road`);
});

test('the loop without a shed', () => {
  // ?yard=off: each road is a dead end at its TTE piece, as before.
  const net = compile(layout);
  assert.equal(net.tableEnds.length >= 2, true);
  for (const l of ['shedArr', 'shedDep']) assert.equal(net.labels[l].paths.b[0].ends[1].length, 0);
});
