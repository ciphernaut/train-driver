import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GAUGE_M, SLIDE_M, runGauge, gaugesOf, carries, canSet, setFor, across, NoRails } from '../src/gauge.js';
import { compile, locate } from '../src/layout.js';
import { buildTrack } from '../src/world.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { getPiece } from '../src/pieces.js';
import { sceneLayout } from '../tools/scene-layout.mjs';

test('the two gauges, and how far a wheel slides between them', () => {
  assert.deepEqual(GAUGE_M, { standard: 1.435, narrow: 0.861 });
  assert.equal(SLIDE_M, 0.287);
  assert.ok(Math.abs(GAUGE_M.standard - 2 * SLIDE_M - GAUGE_M.narrow) < 1e-9);
});
test('runGauge and what a segment carries', () => {
  assert.equal(runGauge(undefined), undefined);
  assert.equal(runGauge('standard'), undefined);
  assert.equal(runGauge('narrow'), 'narrow');
  assert.equal(runGauge('both'), 'both');
  assert.deepEqual(gaugesOf({}), ['standard']);
  assert.deepEqual(gaugesOf({ gauge: 'narrow' }), ['narrow']);
  assert.deepEqual(gaugesOf({ gauge: 'both' }), ['standard', 'narrow']);
  assert.equal(carries({}, 'narrow'), false);
  assert.equal(carries({ gauge: 'both' }, 'narrow'), true);
});
test('a run says its gauge; none means standard and marks nothing', () => {
  const net = compile({ runs: [{ pieces: 'BUF@b S16*3 S16:a' }, { from: 'a.b', gauge: 'both', pieces: 'CH16:ch S16*3 S16:four' },
    { from: 'four.b', gauge: 'narrow', pieces: 'NR36L*2 S16*2 BUF' }], stops: [] });
  const of = g => net.segments.filter(s => s.gauge === g).length;
  assert.ok(of('both') >= 5 && of('narrow') >= 5);
  assert.deepEqual(gaugesOf(net.segments[1]), ['standard']);
  assert.equal('gauge' in net.segments[1], false);
  assert.equal(net.segments.filter(s => s.changer).length, 1);
  assert.deepEqual(net.faults, []);
});
test('a changer carries both whatever its run says, end 0 its standard side however it is entered', () => {
  const net = compile({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*3 S16:a' }, { from: 'a.b', pieces: 'CH16@b:ch' },
    { from: 'ch.a', pieces: 'S16*2 BUF' }], stops: [] });
  const ch = net.segments.find(s => s.changer);
  assert.equal(ch.gauge, 'both');
  assert.equal(ch.ends[1][0].seg.gauge, 'narrow');
  assert.equal('gauge' in ch.ends[0][0].seg, false);
  assert.deepEqual(net.faults, []);
});
test('runGauge refuses nonsense', () => {
  assert.throws(() => runGauge('wide'), /gauge/);
  assert.throws(() => compile({ runs: [{ gauge: 'wide', pieces: 'BUF@b BUF' }], stops: [] }), /gauge/);
});
test('the narrow pieces are radius 36 and narrow only', () => {
  for (const id of ['NR36L', 'NR36R', 'NSW36L', 'NSW36R']) {
    const p = getPiece(id), turning = p.paths.at(-1).prims[0];
    assert.equal(p.narrowOnly, true, id);
    assert.equal(p.invented, true, id);
    assert.equal(turning.r, 36, id);
    assert.equal(turning.deg, 22.5, id);
    assert.equal(turning.turn, id.endsWith('L') ? 1 : -1, id);
  }
  assert.equal(getPiece('NSW36L').kind, 'switch');
  assert.equal(getPiece('NSW36L').paths[0].prims[0].len, 32);
  assert.equal(getPiece('CH16').kind, 'changer');
  assert.equal(getPiece('CH16').ports.b.x, 16);
});
test('a narrow-only piece in a run that carries standard is a fault', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 NR36L BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /NR36L at 68, 0 studs/);      // as laid, before the layout is centred
});
test('narrow points are one fault however many of their legs carry standard', () => {
  const net = compile({ runs: [{ pieces: 'BUF@b NSW36L:p BUF' }, { from: 'p.branch', pieces: 'BUF' }], stops: [] });
  assert.equal(net.faults.length, 1);
  assert.match(net.faults[0], /NSW36L/);
});
test('a changer must have standard on its a side and narrow on its b side', () => {
  const net = compile({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*4 CH16 S16*4 BUF' }], stops: [] });
  assert.match(net.faults.join('\n'), /changer has no standard track on its a side/);
  assert.doesNotMatch(net.faults.join('\n'), /b side/);
  const other = compile({ runs: [{ pieces: 'BUF@b S16*4 CH16 S16*4 BUF' }], stops: [] });
  assert.match(other.faults.join('\n'), /changer has no narrow track on its b side/);
  assert.doesNotMatch(other.faults.join('\n'), /a side/);
});
test('legGauge sets one leg of points apart', () => {
  const net = compile({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 SW104L:fork S16*4 BUF' },
    { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*4 BUF' }], legGauge: { 'fork.branch': 'narrow' }, stops: [] });
  const leg = net.segments.find(s => s.sw && s.leg === 'branch');
  assert.equal(leg.gauge, 'narrow');
  assert.equal(net.segments.find(s => s.sw && s.leg === 'straight').gauge, 'both');
});
test('legGauge can make a leg standard, and refuses points or ways that are not there', () => {
  const runs = [{ gauge: 'both', pieces: 'BUF@b SW104L:fork BUF' }, { from: 'fork.branch', pieces: 'BUF' }];
  const net = compile({ runs, legGauge: { 'fork.branch': 'standard' }, stops: [] });
  assert.equal('gauge' in net.segments.find(s => s.leg === 'branch'), false);
  assert.throws(() => compile({ runs, legGauge: { 'knife.branch': 'narrow' }, stops: [] }), /legGauge/);
  assert.throws(() => compile({ runs, legGauge: { 'fork.left': 'narrow' }, stops: [] }), /legGauge/);
  assert.throws(() => compile({ runs, legGauge: { 'fork.branch': 'wide' }, stops: [] }), /gauge/);
});
test('no existing layout gains a gauge', () => {
  for (const id of ['default', 'scene-ashby-vale', 'scene-steelworks', 'scene-thornfield']) {
    const net = compile(sceneLayout(id));
    assert.equal(net.segments.some(s => 'gauge' in s || 'changer' in s), false, id);
    assert.deepEqual(net.faults, [], id);
  }
});

// The tool on a layout in a module of its own: run as a child, as a layout author runs it.
function checkLayout(layout) {
  const scratch = fileURLToPath(new URL('../scratch/', import.meta.url));
  fs.mkdirSync(scratch, { recursive: true });
  const dir = fs.mkdtempSync(path.join(scratch, 'gauge-test-'));
  try {
    const file = path.join(dir, 'line.mjs');
    fs.writeFileSync(file, `export const layout = ${JSON.stringify(layout)};\n`);
    const tool = fileURLToPath(new URL('../tools/check-layout.mjs', import.meta.url));
    return spawnSync(process.execPath, [tool, path.relative(process.cwd(), file)], { encoding: 'utf8' });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
test('check-layout passes a layout in a module of its own', () => {
  const run = checkLayout({ runs: [{ pieces: 'BUF@b S16*4 BUF' }], stops: [] });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /every end is joined/);
});
test('check-layout fails on a gauge fault and prints it', () => {
  const run = checkLayout({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 NR36L BUF' }], stops: [] });
  assert.equal(run.status, 1, run.stdout + run.stderr);
  assert.match(run.stdout, /^FAULT: NR36L at 68, 0 studs: a narrow-only piece/m);
  assert.doesNotMatch(run.stdout, /every end is joined|OPEN END|NEAR MISS|FOUL/);
});

// --- a train keeps to its own rails ---
// Buffers, a standard road, the changer, four rails, points: straight
// on to buffers on four rails, or off to a narrow road.
const LINE = { runs: [{ pieces: 'BUF@b S16*7 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch S16*6 SW104L:fork S16*4 BUF' },
  { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*4 S16:deep S16*3 BUF' }], legGauge: { 'fork.branch': 'narrow' }, stops: [] };
const STD = undefined, NARROW = [0.861], BOTH = [1.435, 0.861];
const stock = gaugesM => buildPackVehicle({ id: `test-${gaugesM ? gaugesM.join('-') : 'std'}`, kind: 'train', train: { lengthM: 6, ...(gaugesM && { gaugesM }) } }, new THREE.Group());
/** A train with nobody at the regulator but the test, standing with its front at a place. */
function put(track, label, alongM, gauges, { auto = false, back = false, mode = 'auto' } = {}) {
  track.switches[0].mode = mode;
  const t = new Train(track, gauges.map(stock), []), loc = locate(track, label, alongM);
  t.unsignalled = true; t.auto = auto;
  t.place(back ? { ...loc, dir: -loc.dir } : loc);
  t.update(0);
  return t;
}
const under = t => t.path.filter(e => e.s0 < t.s && e.s0 + e.seg.len > t.s - t.length).map(e => e.seg);
const room = t => t.path.at(-1).s0 + t.path.at(-1).seg.len - t.s;
/** Roll on at this speed until the train is brought to a stand (or comes off), looking at the track under it all the way. */
function roll(t, speed, look = () => {}) {
  for (let i = 0; i < 4000; i++) {
    t.speed = speed; t.update(0.05); look(under(t));
    if (t.derailed || t.speed === 0) return t;
  }
  assert.fail('never brought to a stand');
}
const neverNarrow = segs => assert.ok(segs.every(s => s.gauge !== 'narrow'), 'on narrow-only track');

test('canSet, setFor, across', () => {
  assert.deepEqual(canSet({ train: {} }), ['standard']);
  assert.deepEqual(canSet(undefined), ['standard']);
  assert.deepEqual(canSet({ train: { gaugesM: [1.435, 0.861] } }), ['standard', 'narrow']);
  assert.deepEqual(canSet({ train: { gaugesM: [0.861] } }), ['narrow']);
  assert.equal(setFor(['standard'], { gauge: 'narrow' }), null);
  assert.equal(setFor(['narrow'], {}), null);
  assert.equal(setFor(['standard', 'narrow'], { gauge: 'both' }), 'standard');
  assert.equal(setFor(['standard', 'narrow'], { gauge: 'narrow' }), 'narrow');
  assert.equal(across('standard', ['standard', 'narrow'], { changer: true, gauge: 'both' }, 1), 'narrow');
  assert.equal(across('narrow', ['standard', 'narrow'], { changer: true, gauge: 'both' }, -1), 'standard');
  assert.equal(across('standard', ['standard'], { changer: true, gauge: 'both' }, 1), 'standard');
  assert.equal(across('standard', ['standard', 'narrow'], { gauge: 'both' }, 1), 'standard');
});
test('a standard train with the lever thrown to the narrow leg stops as at buffers', () => {
  const track = buildTrack(LINE), t = put(track, 'ch', 10, [STD], { mode: 'branch' });
  roll(t, 2, neverNarrow);
  assert.equal(t.speed, 0);
  assert.equal(t.derailed, null);
  assert.ok(room(t) < 0.6 && t.path.at(-1).seg.ends[t.path.at(-1).dir > 0 ? 1 : 0].length === 2, 'at the toe of the points');
  // The lever put back, the straight leg is there again.
  track.switches[0].mode = 'straight';
  t.update(0);
  assert.ok(room(t) > 10);
});
test('the same at 6 m/s comes off, by the rule for buffers', () => {
  const t = roll(put(buildTrack(LINE), 'ch', 10, [STD], { mode: 'branch' }), 6, neverNarrow);
  assert.ok(t.derailed);
  assert.equal(t.derailed.minor, true);
});
test('the auto-driver never takes a leg its train has no rails for, whatever the lever says', () => {
  for (const mode of ['auto', 'branch']) {
    const t = roll(put(buildTrack(LINE), 'ch', 10, [STD], { auto: true, mode }), 2, neverNarrow);
    assert.equal(t.path.at(-1).seg.piece, 'BUF', mode);
    assert.equal(t.path.at(-1).seg.gauge, 'both', mode);
    assert.equal(t.derailed, null, mode);
  }
});
test('a stop beyond a gauge a train cannot run on does not draw it up that leg', () => {
  // The branch is standard at first, then narrow, with a stop on the narrow: not for a standard train.
  const track = buildTrack({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*5 S16:a SW104L:fork S16*4 BUF' }, { from: 'fork.branch', gauge: 'both', pieces: 'S16 S16:join' },
    { from: 'join.b', gauge: 'narrow', pieces: 'S16*4 S16:deep S16*3 BUF' }], stops: [] });
  track.labels.deep.at.seg.stops.push({ name: 'Deep', serves: ['passenger'], d: 1 });
  for (const [gauges, leg] of [[[STD], 'straight'], [[NARROW], 'branch']]) {
    const t = put(track, 'a', 0, gauges, { auto: true });
    assert.equal(t.path.find(e => e.seg.sw).seg.leg, leg);
  }
});
test('a narrow train takes the narrow leg, and meets the end of its rails at the changer', () => {
  const track = buildTrack(LINE), t = put(track, 'ch', 10, [NARROW], { mode: 'branch' });
  assert.equal(t.changes, false);
  roll(t, 2);
  assert.ok(under(t).every(s => s.gauge === 'narrow'));
  t.dir = -1; roll(t, -2);
  assert.equal(t.derailed, null);
  assert.ok(under(t).some(s => s.changer) && under(t).every(s => s.gauge === 'both'));
});
test('a train that can change has a way over the changer, on to the narrow and back to the standard', () => {
  const track = buildTrack(LINE), t = put(track, 'std', 0, [BOTH, BOTH], { mode: 'branch' });
  assert.equal(t.changes, true);
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['standard', 'standard']);
  assert.equal(t.path.at(-1).seg.gauge, 'narrow');
  const home = put(track, 'deep', 0, [BOTH, BOTH], { back: true, mode: 'branch' });
  assert.deepEqual(home.vehicles.map(v => v.userData.gauge), ['narrow', 'narrow']);
  assert.equal(home.path.at(-1).seg.gauge, undefined);
  // One that cannot change, coupled behind, holds it to the four rails.
  const mixed = put(track, 'std', 0, [BOTH, STD]);
  assert.equal(mixed.path.at(-1).seg.gauge, 'both');
  assert.ok(!mixed.path.some(e => e.seg.gauge === 'narrow'));
  mixed.auto = true; track.switches[0].mode = 'branch'; mixed.reroute();
  assert.ok(!mixed.path.some(e => e.seg.gauge === 'narrow'));
});
test('a train that can change, stood across the changer, is set each vehicle for its own side of it', () => {
  // On narrow alone beyond the strip, so the two sides are two gauges.
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*7 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch' }, { from: 'ch.b', gauge: 'narrow', pieces: 'S16*8 BUF' }], stops: [] });
  const t = new Train(track, [stock(BOTH), stock(BOTH)], []);
  t.unsignalled = true; t.auto = false;
  t.place(locate(track, 'ch', 8)); t.update(0);          // their middles 5 m beyond the start of the strip, and 1.6 m short of it
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['narrow', 'standard']);
  assert.ok(t._routeFits());
  t.place({ ...locate(track, 'std', 0.5), dir: -1 }); t.update(0);
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['standard', 'narrow']);
  assert.ok(t._routeFits());
});
test('a vehicle is not stood where it has no rails', () => {
  const track = buildTrack(LINE), t = new Train(track, [stock(STD)], []);
  assert.throws(() => t.place(locate(track, 'deep', 10)), /test-std.*rails.*deep/);
  assert.deepEqual(t.path, []);
  const { seg, d, dir } = locate(track, 'deep');
  assert.throws(() => t.place({ seg, d, dir }), /test-std.*rails.*S16 at -?\d+, -?\d+ m/);
  // Any vehicle of the train, not the first alone; and nothing is changed by the refusal.
  const two = put(track, 'ch', 12, [BOTH, STD]);
  const was = [two.s, two.path.length];
  assert.throws(() => two.place(locate(track, 'deep')), /test-std/);
  assert.deepEqual([two.s, two.path.length], was);
  assert.deepEqual(two.vehicles.map(v => v.userData.gauge), ['standard', 'standard']);
});
test('two gauges coupled on four-rail track are held to track with both', () => {
  const track = buildTrack(LINE), t = put(track, 'ch', 20, [NARROW], { mode: 'branch' });
  assert.ok(t.path.some(e => e.seg.gauge === 'narrow'));
  const other = put(track, 'ch', 20 - t.length - 0.6, [STD], { mode: 'branch' });
  t.join(other);
  assert.ok(!t.path.some(e => e.seg.gauge !== 'both'), 'the route it had, on to the narrow leg, is given up');
  assert.equal(t.fits(track.labels.ch.at.seg), true);
  assert.equal(t.fits(track.labels.std.at.seg), false);
  assert.equal(t.fits(track.labels.deep.at.seg), false);
  const both = segs => assert.ok(segs.every(s => s.gauge === 'both'));
  for (const mode of ['branch', 'straight']) {
    track.switches[0].mode = mode; t.reroute();
    t.dir = 1; roll(t, 2, both);
    assert.equal(t.derailed, null);
    t.dir = -1; roll(t, -2, both);
    assert.equal(t.derailed, null);
    assert.ok(under(t).some(s => s.changer), 'backed to the end of the narrow rails');
  }
});
test('turned on a turntable, a vehicle stays set as it was', () => {
  const track = buildTrack({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*4 TT96:table S16*4 BUF' }], stops: [] });
  const t = new Train(track, [stock(BOTH)], []);
  t.unsignalled = true; t.auto = false;
  t.place(locate(track, 'table', 15)); t.vehicles[0].userData.gauge = 'narrow'; t.update(0);
  assert.equal(t.turnTable(), '');
  for (let i = 0; i < 400 && t.turning; i++) t.update(0.05);
  assert.equal(t.turning, null);
  assert.equal(t.vehicles[0].userData.gauge, 'narrow');
});
test('the way to a train in trouble is looked for on rails of its own gauge only', () => {
  const track = buildTrack({ ...LINE, runs: [LINE.runs[0], LINE.runs[1], { from: 'fork.branch', gauge: 'narrow', pieces: 'S16*30 S16:deep S16*3 BUF' }] });
  const wreck = put(track, 'deep', 4, [NARROW]);
  for (const [gauges, found] of [[[STD], false], [[NARROW], true]]) {
    const t = put(track, 'ch', 10, gauges, { auto: true });
    t.errand = { train: wreck, pos: wreck.frameAt(wreck.s - 3).pos.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 };
    t.reroute();
    assert.equal(t.errandDistance() !== null, found);
  }
});

// The changer with narrow alone beyond it: 4.6 m of strip from 'ch'.
const STRIP = { runs: [{ pieces: 'BUF@b S16*7 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch' }, { from: 'ch.b', gauge: 'narrow', pieces: 'S16*8 BUF' }], stops: [] };
test('every vehicle is judged on the track it stands on, not the front of the train alone: no rails behind', () => {
  const track = buildTrack(STRIP), t = new Train(track, [stock(NARROW), stock(NARROW)], []);
  t.unsignalled = true; t.auto = false;
  t.place(locate(track, 'ch', 20));
  const { path, s } = t;
  // The front on the strip, the rest over standard track; then only the tail of the second still there.
  for (const m of [2, 12]) assert.throws(() => t.place(locate(track, 'ch', m)), NoRails);
  assert.throws(() => t.place(locate(track, 'std'), 6), NoRails);
  assert.equal(t.path, path); assert.equal(t.s, s);
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['narrow', 'narrow']);
  t.place(locate(track, 'ch', 13.5)); t.update(0);         // (wholly beyond the standard track, and the half metre a train is kept from the end of its way)
  assert.equal(t.s, 0);
});
test('every vehicle is judged on the track it stands on: a standard one on the strip behind one beyond it', () => {
  const track = buildTrack(STRIP), t = new Train(track, [stock(BOTH), stock(STD)], []);
  t.unsignalled = true; t.auto = false;
  t.place(locate(track, 'ch', 8));
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['narrow', 'standard']);
  const at = t.frameAt(t.s).pos.clone(), tail = t.frameAt(t.s - t.length).pos.clone();
  t.update(0);
  assert.ok(t.frameAt(t.s).pos.distanceTo(at) < 1e-9 && t.frameAt(t.s - t.length).pos.distanceTo(tail) < 1e-9, 'it stays where it was put');
  // A little further on the second would hang over narrow track alone.
  assert.throws(() => t.place(locate(track, 'ch', 12)), NoRails);
});
test('a train put down across the end of the four rails is set for all the track under it', () => {
  // Backed on to the four rails out of the narrow road: standard would do for the front, not for the tail.
  const track = buildTrack({ runs: [{ gauge: 'both', pieces: 'BUF@b S16*7 S16:four' }, { from: 'four.b', gauge: 'narrow', pieces: 'S16:in S16*7 BUF' }], stops: [] });
  const t = new Train(track, [stock(BOTH), stock(BOTH)], []);
  t.unsignalled = true; t.auto = false;
  t.place({ ...locate(track, 'four'), dir: -1 }); t.update(0);
  assert.deepEqual(t.vehicles.map(v => v.userData.gauge), ['narrow', 'narrow']);
  assert.ok(t._routeFits());
});
test('a label that is not there is no refusal', () => {
  const track = buildTrack(STRIP);
  assert.throws(() => locate(track, 'nowhere'), e => !(e instanceof NoRails));
});
