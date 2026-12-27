// The engine shed's geometry (src/shed.js): its sizes, its roads and where its turntable stands.
import test from 'node:test';
import assert from 'node:assert/strict';
import { compile, DEFAULT_LAYOUT, STUD_M } from '../src/layout.js';
import { TABLE_R, FAN, shedDef, shedPlace, shedRoads, fillOrder, parkRho, shedClear } from '../src/shed.js';

const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} is not ${b}`);

test('a yard that says nothing is today\'s shed', () => {
  const d = shedDef({ arrive: 'a', depart: 'b' });
  assert.deepEqual([d.stalls, d.open, d.road, d.roofFrom, d.look], [6, 0, 112, 16, 'plain']);
  assert.deepEqual(fillOrder(6, 0), [1, 4, 2, 3, 0, 5]);
  near(shedClear(d), (48 + 112) * STUD_M + 10, 1e-9, 'levelled ground');
  near(shedClear({ arrive: 'a', depart: 'b' }), shedClear(d), 0, 'as a layout writes it');
  near(TABLE_R, 48 * STUD_M, 0, 'half a 96-stud table');
  near(FAN, Math.PI / 12, 1e-12, 'fifteen degrees');
});

test('fewer roads keep today\'s order; more with a roof over all fill from the middle', () => {
  assert.deepEqual(fillOrder(4, 0), [1, 2, 3, 0]);
  const o = fillOrder(9, 0);
  assert.deepEqual([...o].sort((a, b) => a - b), [...Array(9).keys()]);
  assert.equal(o[0], 4);
});

test('eleven roads, two open at each end, fifteen degrees apart', () => {
  const r = shedRoads(shedDef({ stalls: 11, open: 2, road: 130 }), 0);
  assert.equal(r.length, 11);
  assert.deepEqual(r.map(x => x.roofed), [false, false, true, true, true, true, true, true, true, false, false]);
  for (let i = 1; i < 11; i++) near(r[i].angle - r[i - 1].angle, Math.PI / 12, 1e-9, 'apart');
  near(r[10].angle, 75 * Math.PI / 180, 1e-9, 'the end road');
  near(r[0].len, 130 * STUD_M, 1e-9, 'length');
});

test('engines take roofed and open roads by turns, each road once', () => {
  const o = fillOrder(11, 2);
  assert.deepEqual([...o].sort((a, b) => a - b), [...Array(11).keys()]);
  assert.ok([0, 1, 9, 10].includes(o[2]), 'the third engine stands in the open');
  assert.ok(o.slice(0, 2).every(i => i >= 2 && i <= 8));
});

test('today\'s shed stands an engine where it did', () => {
  const def = shedDef({}), road = shedRoads(def, 0)[1];
  near(parkRho(16, road, def), TABLE_R + 18, 1e-9, 'just in at the door');
  near(parkRho(27, road, def), TABLE_R + road.len - 2 - 13.5, 1e-9, 'a long one: 2 m short of the end of the road');
  near(parkRho(27, { len: 20, roofed: true }, def), TABLE_R + 20 - 2 - 13.5, 1e-9, 'short of the end of a short road');
});

test('a long engine under the roof: nose out, tail clear of the pit', () => {
  const def = shedDef({ stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works' });
  const road = shedRoads(def, 0)[5];
  for (const len of [8, 16, 26.6]) {
    const rho = parkRho(len, road, def);
    assert.ok(rho - len / 2 >= TABLE_R + 3 - 1e-9, `tail clear at ${len} m`);
    assert.ok(rho + len / 2 <= TABLE_R + road.len, 'short of the back wall');
  }
  near(parkRho(16, road, def) - 16 / 2, TABLE_R + 8 - 2, 1e-9, 'nose 2 m out of the doorway');
  const flush = shedDef({ road: 130, roofFrom: 0, look: 'works' });
  near(parkRho(16, road, flush) - 16 / 2, TABLE_R + 3, 1e-9, 'no apron: still 3 m clear of the pit');
  near(parkRho(16, shedRoads(def, 0)[0], def), TABLE_R + road.len / 2, 1e-9, 'in the open: the middle of the road');
});

// A straight running line with a loop off it, whose two halves end at the turntable: `gap` studs
// between the table's two points (the running line is to the right of the road on shed).
const loop = between => compile({ runs: [
  { pieces: `S16:start SW104L:shedIn ${between} SW104R@straight:shedOut S16` },
  { from: 'shedIn.branch', pieces: 'R104R R104BR TTE:shedArr' },
  { from: 'shedOut.branch', pieces: 'R104L R104BL TTE:shedDep' },
] });
const DEF = { arrive: 'shedArr', depart: 'shedDep' };

test('a long engine on a short open road keeps its near end 3 m from the pit', () => {
  const def = shedDef({ stalls: 11, open: 2, look: 'works' }), road = shedRoads(def, 0)[0];     // (112 studs: 32 m)
  near(parkRho(26.6, road, def) - 13.3, TABLE_R + 3, 1e-9, 'clear of the pit');
  near(parkRho(16, road, def), TABLE_R + road.len / 2, 1e-9, 'a shorter one stays mid-road');
  const long = shedDef({ stalls: 11, open: 2, road: 130, look: 'works' }), r = shedRoads(long, 0)[0];
  near(parkRho(26.6, r, long), TABLE_R + r.len / 2, 1e-9, 'Thornfield\'s roads: as before');
});

test('a long engine on the default road stops short of the back wall', () => {
  const def = shedDef({ look: 'works' }), road = shedRoads(def, 0)[2];
  for (const len of [8, 16, 26.6]) {
    const rho = parkRho(len, road, def);
    assert.ok(rho + len / 2 <= TABLE_R + road.len - 2 + 1e-9, `far end short of the end of the road at ${len} m`);
    assert.ok(rho - len / 2 >= TABLE_R + 3 - 1e-9, `near end clear of the pit at ${len} m`);
  }
  near(parkRho(8, road, def) - 4, TABLE_R + 16 - 2, 1e-9, 'a short one still noses 2 m out');
  near(parkRho(26.6, road, def) + 13.3, TABLE_R + road.len - 2, 1e-9, 'a long one gives way to the back wall');
  // A road too short for both: the pit's clearance wins, and the engine runs past the end.
  near(parkRho(26.6, { len: 30, roofed: true }, def) - 13.3, TABLE_R + 3, 1e-9, 'too short a road');
});

test('roads that cross stand the table where it was', () => {
  const p = shedPlace(compile(DEFAULT_LAYOUT), DEFAULT_LAYOUT.yard);
  assert.equal(p.through, false);
  // (what yardPlace gave for the default line before the geometry moved here)
  near(p.x, -606.3826956297996, 1e-9, 'x');
  near(p.y, 213.6243404090029, 1e-9, 'y');
  near(p.out, 3.141592653589793, 1e-9, 'out');
});

test('two roads that face each other make a through shed, the fan away from the line', () => {
  const track = loop('S16*11 S8'), p = shedPlace(track, DEF);
  assert.equal(p.through, true);
  near(p.x, (p.arrive.x + p.depart.x) / 2, 1e-9, 'midway x');
  near(p.y, (p.arrive.y + p.depart.y) / 2, 1e-9, 'midway y');
  near(Math.hypot(p.x - p.arrive.x, p.y - p.arrive.y), TABLE_R, 0.3, 'at the edge of the table');
  const line = track.labels.start.at.seg;
  assert.ok(p.y > line.y + 1, 'the table is off the line');
  near(Math.cos(p.out), 0, 1e-9, 'square to the road');
  near(Math.sin(p.out), 1, 1e-9, 'away from the line');
  // A layout may say which side of the road on shed the fan is.
  near(Math.sin(shedPlace(track, { ...DEF, side: 'right' }).out), -1, 1e-9, 'side: right');
  near(Math.sin(shedPlace(track, { ...DEF, side: 'left' }).out), 1, 1e-9, 'side: left');
  // The other way about: on shed from the far end, the line on the left.
  near(Math.sin(shedPlace(track, { arrive: 'shedDep', depart: 'shedArr' }).out), 1, 1e-9, 'swapped');
});

test('roads that neither cross nor face are refused', () => {
  assert.throws(() => shedPlace(loop('S16*11 S8 S2 S2'), DEF), /neither cross nor face/);
  const beside = compile({ runs: [{ at: [0, 0, 0], pieces: 'TTE:shedArr' }, { at: [100, 16, 180], pieces: 'TTE:shedDep' }] });
  assert.throws(() => shedPlace(beside, DEF), /neither cross nor face/);
  const backs = compile({ runs: [{ at: [0, 0, 180], pieces: 'TTE:shedArr' }, { at: [88, 0, 0], pieces: 'TTE:shedDep' }] });
  assert.throws(() => shedPlace(backs, DEF), /neither cross nor face/);
});

test('bad definitions throw', () => {
  assert.throws(() => shedDef({ stalls: 4, open: 2 }));
  assert.throws(() => shedDef({ look: 'grand' }));
  assert.throws(() => shedDef({ side: 'Left' }), /side/);
  for (const side of ['left', 'right', undefined]) assert.equal(shedDef({ side }).side, side);
});
