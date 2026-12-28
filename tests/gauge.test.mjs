import { test } from 'node:test';
import assert from './assert.mjs';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { GAUGE_M, SLIDE_M, runGauge, gaugesOf, carries, canSet, setFor, across, NoRails, CHANGER_MAX, CHANGER_AUTO, slideAt, craneReaches, railEnds, narrowOnly, blockFor } from '../src/gauge.js';
import { compile, locate } from '../src/layout.js';
import { RAIL_TOP, buildTrack, buildTrackMesh, makeGround, segFrame } from '../src/world.js';
import { boreFor, boreProfile, buildTunnels } from '../src/tunnel.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildBlocks, buildSignals } from '../src/signals.js';
import { curveLimit } from '../src/limits.js';
import { WORLDS } from '../src/worlds.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { getPiece } from '../src/pieces.js';
import { sceneLayout } from '../tools/scene-layout.mjs';
import { runWorld } from '../tools/run-world.mjs';
import { layout as TEST_LINE } from '../generators/narrow-test-line.mjs';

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
  if (track.switches.length) track.switches[0].mode = mode;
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

// --- the changer at work ---
const gauges = t => t.vehicles.map(v => v.userData.gauge);
const slides = t => t.vehicles.map(v => v.userData.slide);
const middle = (t, v) => t.s - v.userData.offset;
/** A vehicle's rails, from end to end: every segment under any part of it. */
const beneath = (t, { userData: u }) => t.path.filter(e => e.s0 < t.s - u.offset + u.length / 2 && e.s0 + e.seg.len > t.s - u.offset - u.length / 2);
/** Has every vehicle rails under it, as it is set? (Over the strip its ends are set by the sides they are on.) */
function onItsRails(t) {
  for (const v of t.vehicles) for (const { seg } of beneath(t, v)) {
    const { can, gauge } = v.userData, strip = beneath(t, v).find(e => e.seg.changer);
    const sets = strip && can.length > 1 ? can : [gauge];
    assert.ok(sets.some(g => carries(seg, g)), `${v.userData.meta.id}, set to ${gauge}, over ${seg.gauge || 'standard'} track`);
  }
}
/** Roll at a speed until `until` says so, never brought to a stand on the way. */
function run(t, speed, until, look = () => {}) {
  for (let i = 0; i < 4000; i++) {
    t.speed = speed; t.update(0.05); look(t);
    if (until(t)) return t;
    assert.ok(t.derailed || t.speed !== 0, 'brought to a stand before it got there');
  }
  assert.fail('never got there');
}
const strip = t => t.path.find(e => e.seg.changer);
const tailOver = t => t.s - t.length > strip(t).s0 + strip(t).seg.len;
const onStrip = t => under(t).some(s => s.changer);

test('slideAt: from the side it came in by to the side it is going to', () => {
  assert.equal(CHANGER_MAX, 15 / 3.6);
  assert.equal(CHANGER_AUTO, 8 / 3.6);
  assert.deepEqual([-1, 0, 0.25, 1, 2].map(k => slideAt('narrow', k)), [0, 0, 0.25, 1, 1]);
  assert.deepEqual([-1, 0, 0.25, 1, 2].map(k => slideAt('standard', k)), [1, 1, 0.75, 0, 0]);
});
test('over the strip towards the narrow side: set to narrow; back again: standard', () => {
  const t = put(buildTrack(LINE), 'std', 0, [BOTH]), v = t.vehicles[0];
  let last = 0;
  const forward = () => {
    const along = (middle(t, v) - strip(t).s0) / strip(t).seg.len;
    assert.equal(v.userData.gauge, along > 0.5 ? 'narrow' : 'standard');
    assert.ok(Math.abs(v.userData.slide - Math.min(1, Math.max(0, along))) < 1e-9 && v.userData.slide >= last);
    last = v.userData.slide;
  };
  run(t, 2, tailOver, forward);
  assert.deepEqual([gauges(t), slides(t)], [['narrow'], [1]]);
  t.dir = -1;
  run(t, -2, () => t.s < strip(t).s0);
  assert.deepEqual([gauges(t), slides(t)], [['standard'], [0]]);
});
test('a train run the other way about over the strip is set by the side it goes to, too', () => {
  const t = put(buildTrack(LINE), 'deep', 0, [BOTH, BOTH], { back: true, mode: 'branch' });
  assert.deepEqual(gauges(t), ['narrow', 'narrow']);
  run(t, 2, tailOver, () => onItsRails(t));
  assert.deepEqual([gauges(t), slides(t)], [['standard', 'standard'], [0, 0]]);
  t.dir = -1;
  run(t, -2, () => t.s < strip(t).s0);
  assert.deepEqual([gauges(t), slides(t)], [['narrow', 'narrow'], [1, 1]]);
});
test('stopped half-way and backed out, every vehicle is set for the side it leaves by', () => {
  const t = put(buildTrack(LINE), 'std', 0, [BOTH, BOTH]), [a, b] = t.vehicles;
  // One a metre on to the strip: short of its middle, it is still as it came.
  run(t, 2, () => middle(t, a) >= strip(t).s0 + 1);
  t.speed = 0; t.update(0.05);
  assert.deepEqual(gauges(t), ['standard', 'standard']);
  t.dir = -1; run(t, -2, () => t.s < strip(t).s0);
  assert.deepEqual([gauges(t), slides(t)], [['standard', 'standard'], [0, 0]]);
  // The first over and the second not: the one goes back to what it was, the other never left it.
  t.dir = 1; run(t, 2, () => middle(t, b) >= strip(t).s0 + 1);
  t.speed = 0; t.update(0.05);
  assert.deepEqual(gauges(t), ['narrow', 'standard']);
  t.dir = -1; run(t, -2, () => t.s < strip(t).s0, () => onItsRails(t));
  assert.deepEqual([gauges(t), slides(t)], [['standard', 'standard'], [0, 0]]);
});
test('over 15 km/h a changing vehicle comes off there, and it is the small kind', () => {
  for (const gauges of [[BOTH], [STD, BOTH]]) {
    const t = run(put(buildTrack(LINE), 'std', 0, gauges), 5, t => t.derailed || tailOver(t));
    assert.equal(t.derailed?.minor, true);
    assert.ok(beneath(t, t.vehicles.at(-1)).some(e => e.seg.changer), 'the changing vehicle has reached the strip');
  }
  const t = put(buildTrack(LINE), 'std', 0, [BOTH]);
  t.accidents = false;
  run(t, 5, tailOver);
  assert.equal(t.derailed, null);
  assert.deepEqual(gauges(t), ['narrow']);
  // One long step that takes it right over the strip leaves it set as any other crossing does.
  const leap = put(buildTrack(LINE), 'std', 0, [BOTH]);
  leap.accidents = false; leap.speed = 20; leap.update(1);
  assert.ok(tailOver(leap));
  assert.deepEqual([gauges(leap), slides(leap)], [['narrow'], [1]]);
});
test('at 15 km/h and under it passes', () => {
  for (const speed of [4, 15 / 3.6]) {
    const t = run(put(buildTrack(LINE), 'std', 0, [BOTH]), speed, t => t.derailed || tailOver(t));
    assert.equal(t.derailed, null);
    assert.deepEqual(gauges(t), ['narrow']);
  }
});
test('a vehicle that cannot change crosses at any speed, untouched', () => {
  const t = run(put(buildTrack(LINE), 'std', 0, [STD]), 12, t => t.derailed || tailOver(t), t => assert.deepEqual([gauges(t), slides(t)], [['standard'], [0]]));
  assert.equal(t.derailed, null);
});
test('a mixed train: only the changers change, and the others go over at any speed', () => {
  for (const [stockOf, set] of [[[STD, BOTH], ['standard', 'narrow']], [[BOTH, STD], ['narrow', 'standard']]]) {
    const t = put(buildTrack(LINE), 'std', 0, stockOf), changer = t.vehicles[stockOf.indexOf(BOTH)], other = t.vehicles[stockOf.indexOf(STD)];
    let quick = 0;
    for (let i = 0; i < 4000 && !tailOver(t); i++) {
      // Slowly while the one that changes is on the strip or near it, and at 12 m/s whenever it is not.
      const slow = Math.abs(middle(t, changer) - strip(t).s0 - strip(t).seg.len / 2) < strip(t).seg.len / 2 + 4;
      if (!slow && beneath(t, other).some(e => e.seg.changer)) quick++;
      t.speed = slow ? 4 : 12; t.update(0.05);
      assert.equal(t.derailed, null);
      assert.equal(other.userData.gauge, 'standard');
      assert.equal(other.userData.slide, 0);
    }
    assert.ok(quick > 0, 'the other was on the strip at speed');
    assert.deepEqual(gauges(t), set);
  }
});
test('the auto-driver crosses at 8 km/h with a changer aboard, and is not slowed without', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*3 S16:from S16*60 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch S16*60 BUF' }], stops: [] });
  const most = gauges => {
    const t = new Train(track, gauges.map(stock), []);
    t.unsignalled = true;
    t.place(locate(track, 'from'));
    let on = 0, before = 0;
    for (let i = 0; i < 8000 && !(strip(t) && tailOver(t)); i++) {
      t.update(0.05);
      if (onStrip(t)) on = Math.max(on, t.speed); else before = Math.max(before, t.speed);
    }
    assert.ok(tailOver(t));
    assert.equal(t.derailed, null);
    assert.ok(before > 3, 'it runs up to it at its usual speed');
    return on;
  };
  for (const gauges of [[BOTH], [STD, BOTH]]) { const v = most(gauges); assert.ok(v <= CHANGER_AUTO + 0.2 && v > 1, `${v} m/s`); }
  assert.ok(most([STD, STD]) > 3);
});
const EXPLORER = { oldTrack: 3, topKmh: 70, powerKW: 90, effortKN: 14, weightT: 9 };       // one that may be put back by hand
const railed = t => t.vehicles.every(v => carries(t.path[t._at(middle(t, v))].seg, v.userData.gauge));
test('put back on the rails, every vehicle has rails under it', () => {
  // Off on the strip.
  const t = put(buildTrack(LINE), 'std', 0, [BOTH, BOTH]);
  t.engine = EXPLORER;
  run(t, 5, t => t.derailed);
  const was = gauges(t);
  for (let i = 0; i < 100; i++) t.update(0.05);
  assert.equal(t.recover(), true);
  assert.ok(railed(t));
  assert.deepEqual(gauges(t), was);
  t.brake = 0; run(t, 2, tailOver);
  assert.deepEqual(gauges(t), ['narrow', 'narrow']);
  // Off on four rails: each keeps the gauge it has, for there are rails for either.
  t.derail(1); assert.equal(t.recover(), true);
  assert.deepEqual(gauges(t), ['narrow', 'narrow']);
  // Set by the fall to a gauge there are no rails for, it is set right; by the player, or by the crane.
  for (const putBack of [t => t.recover(), t => { t.derailed.lift = true; for (let i = 0; i < 200 && t.derailed; i++) t.update(0.05); }]) {
    const deep = put(buildTrack(LINE), 'deep', 4, [BOTH, BOTH], { mode: 'branch' });
    deep.engine = EXPLORER; deep.derail(1);
    deep.vehicles[1].userData.gauge = 'standard';
    assert.equal(railed(deep), false);
    putBack(deep);
    assert.equal(deep.derailed, null);
    assert.ok(railed(deep));
  }
});
test('the crane reaches only track with standard rails', () => {
  const track = buildTrack(LINE);
  assert.deepEqual(['std', 'ch', 'deep'].map(label => craneReaches(track.labels[label].at.seg)), [true, true, false]);
  assert.equal(craneReaches({ gauge: 'both' }), true);
});

// --- no vehicle is drawn, or pushed, off its own rails ---
// The strip again, and beyond it one narrow piece longer than a train here: its front is on the same piece all the while.
const REACH = { runs: [{ pieces: 'BUF@b S16*7 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch' }, { from: 'ch.b', gauge: 'narrow', pieces: 'TT96 S16*4 BUF' }], stops: [] };
/** Driven on until it is brought to a stand, every vehicle on its own rails all the way. */
function drawn(t, speed) {
  t.dir = Math.sign(speed);
  onItsRails(t); roll(t, speed, () => onItsRails(t)); onItsRails(t);
  return t;
}
const astride = (auto = false) => put(buildTrack(REACH), 'ch', 8, [BOTH, STD], { auto });     // the first beyond the strip, the second on it
test('a train put down with one beyond the strip that can change, and one on it that cannot, stops before the second leaves its rails', () => {
  const t = drawn(astride(), 2), end = strip(t).s0 + strip(t).seg.len, front = t.s - 6.6;
  assert.equal(t.derailed, null);
  assert.ok(end - front > 0.4 && end - front < 0.6, `${end - front} m short of the end of its rails`);
  // And back again: that way there are rails for both.
  drawn(t, -2);
  assert.deepEqual(gauges(t), ['standard', 'standard']);
  assert.equal(t.path[0].seg.piece, 'BUF');
});
test('the same the other way about: backed, it stops before the leading one leaves its rails', () => {
  const track = buildTrack(REACH), t = put(track, 'std', 2.6, [STD, BOTH], { back: true });
  assert.deepEqual(gauges(t), ['standard', 'narrow']);
  drawn(t, -2);
  assert.equal(t.derailed, null);
  drawn(t, 2);
  assert.deepEqual(gauges(t), ['standard', 'standard']);
});
test('and over 4 m/s it comes off there, by the rule for buffers', () => {
  const t = put(buildTrack(REACH), 'ch', 10.62, [BOTH, STD]);        // the first just clear of the strip: that is not what throws it off
  roll(t, 4.1, () => onItsRails(t));
  assert.equal(t.derailed?.minor, true);
});
test('the auto-driver stops short of it by itself', () => {
  const t = astride(true);
  for (let i = 0; i < 1200; i++) { t.update(0.05); onItsRails(t); }
  assert.equal(t.derailed, null);
  assert.equal(t.speed, 0);
});
test('coupled to a standard vehicle on the strip, an engine beyond it that can change is held there too', () => {
  const track = buildTrack(REACH), t = put(track, 'ch', 8, [BOTH]);
  t.join(put(track, 'ch', 1.4, [STD]));
  const at = t.s;
  t.update(0);
  assert.equal(t.s, at);
  drawn(t, 2);
  assert.equal(t.derailed, null);
  assert.ok(t.s - at < 3);
  drawn(t, -2);
  assert.deepEqual(gauges(t), ['standard', 'standard']);
});
test('and so is one that is narrow only: neither is moved by the coupling, nor leaves its rails', () => {
  const track = buildTrack(REACH), t = put(track, 'ch', 8, [NARROW]), other = put(track, 'ch', 1.4, [STD]);
  const tail = other.frameAt(other.s - other.length).pos.clone();
  t.join(other);
  const at = t.s;
  t.update(0);
  assert.equal(t.s, at);
  assert.ok(t.frameAt(t.s - t.length).pos.distanceTo(tail) < 0.05, 'the way behind it is the track the wagon stands on');
  for (const speed of [2, -2, 2]) { drawn(t, speed); assert.equal(t.derailed, null); }
});

// --- off the rails where the crane cannot come ---
const lies = t => { t.derail(1); for (let i = 0; i < 100; i++) t.update(0.05); assert.ok(t.derailed); return t; };
test('a vehicle has its slide from the start, before it has run at all', () => {
  assert.deepEqual([[STD], [NARROW], [BOTH]].map(g => slides(new Train(buildTrack(LINE), g.map(stock), []))), [[0], [1], [0]]);
  const track = buildTrack(STRIP), t = new Train(track, [stock(BOTH), stock(BOTH)], []);
  t.place(locate(track, 'ch', 20));
  assert.deepEqual(slides(t), [1, 1]);
  t.place(locate(track, 'ch', 6));                 // the middle of the first 3 m along the strip, the second not come to it
  assert.ok(Math.abs(slides(t)[0] - 3 / 4.592) < 1e-9, `${slides(t)[0]}`);
  assert.equal(slides(t)[1], 0);
});
test('a train lying partly on narrow-only track is not in the crane\'s queue', () => {
  const track = buildTrack(STRIP), at = (m, gauges) => put(track, 'ch', m, gauges);
  const partly = at(8, [BOTH, STD]);
  assert.deepEqual(partly.standsOn().map(s => s.gauge), under(partly).map(s => s.gauge));
  assert.ok(partly.standsOn().some(s => s.gauge === 'narrow') && partly.standsOn().some(s => s.gauge === 'both'));
  assert.equal(partly.inCranesReach, false);
  assert.equal(at(20, [BOTH]).inCranesReach, false);
  assert.equal(at(4, [BOTH, STD]).inCranesReach, true);
  assert.equal(put(track, 'std', 0, [STD]).inCranesReach, true);
});
test('where the crane cannot come the player puts any train back, and its note says so', () => {
  const t = lies(put(buildTrack(LINE), 'deep', 4, [BOTH, NARROW], { mode: 'branch' }));
  assert.equal(t.engine, null);                    // no rail explorer
  assert.match(t.status, /^off the rails: .*press I to put it back$/);
  assert.doesNotMatch(t.status, /waiting/);
  assert.equal(t.rescue, t.status.replace('off the rails: ', ''), 'the desk shows it too');
  t.vehicles[0].userData.gauge = 'standard';
  assert.equal(t.recover(), true);
  assert.equal(t.derailed, null);
  assert.ok(railed(t));
  // Left alone, its crew still right it in the end, and the note goes with the fall.
  lies(t).derailed.lift = true;
  for (let i = 0; i < 100; i++) t.update(0.05);
  assert.equal(t.derailed, null);
  assert.ok(!t.rescue);
});
test('where the crane can come the same train waits for it, as ever', () => {
  const t = lies(put(buildTrack(LINE), 'std', 0, [BOTH, BOTH]));
  assert.equal(t.status, 'off the rails: waiting for the breakdown crane');
  assert.equal(t.selfRecovers, false);
  assert.equal(t.recover(), false);
  assert.ok(t.derailed);
  t.rescue = 'next in the queue'; t.update(0.05);
  assert.equal(t.status, 'off the rails: next in the queue');
});

// --- drawing, and the line to see it on ---
test('the test line is sound, by the tool a layout author runs', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const run = spawnSync(process.execPath, ['tools/check-layout.mjs', 'generators/narrow-test-line.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /every end is joined/);
});
test('the test line is a scene pack that is in no list of worlds, and the pack holds the line as it is now', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8'));
  assert.equal(pack.kind, 'scene');
  assert.deepEqual(pack.scene.layout, TEST_LINE);
  assert.equal(WORLDS.some(w => w.id === 'scene-narrow-test'), false);
});
test('left to the auto-driver for 300 s, Brass Halcyon crosses the changer either way and stays on the rails', async () => {
  const { at, ...halcyon } = TEST_LINE.trains[0];
  assert.deepEqual(halcyon.locos, ['train-loco-gyro']);
  const visits = async (from, facing = 1) => {
    const run = await runWorld({ layout: TEST_LINE, seconds: 300, trains: [{ ...halcyon, label: from, facing }] });
    assert.deepEqual(run.derailed, []);
    return run.visited[halcyon.name];
  };
  const out = await visits(at);
  assert.ok(out.includes('ch') && out.includes('stub'), String(out));
  const round = await visits('bend');                          // and, stood on the narrow road, round the curve and through the narrow points
  assert.ok(round.includes('split.straight') && round.includes('deepEnd'), String(round));
  const home = await visits('bend', -1);                       // and, facing the other way, back to the standard road
  assert.ok(home.includes('ch') && home.includes('std'), String(home));
});
test('railEnds: the rails that end where the other gauge goes on, and not at a changer or buffers', () => {
  const said = net => railEnds(net).map(r => `${r.gauge} of ${r.seg.leg || r.seg.piece} ${r.end}`);
  assert.deepEqual(said(compile(LINE)), []);
  // A scrap of four rails in standard track ends the narrow pair twice; where the gauges meet with no changer both end.
  const run = (gauge, pieces, from) => ({ ...(from && { from }), gauge, pieces });
  assert.deepEqual(said(compile({ runs: [run('standard', 'BUF@b S16:a'), run('both', 'S16:b', 'a.b'), run('standard', 'BUF', 'b.b')], stops: [] })), ['narrow of S16 0', 'narrow of S16 1']);
  assert.deepEqual(said(compile({ runs: [run('standard', 'BUF@b S16:a'), run('narrow', 'BUF', 'a.b')], stops: [] })), ['standard of S16 1', 'narrow of BUF 0']);
  // Points whose two ways both have the rails that end at the toe have one pair there, not two.
  assert.deepEqual(said(compile({ runs: [run('standard', 'BUF@b S16:a'), run('both', 'SW104L:p BUF', 'a.b'), run('both', 'BUF', 'p.branch')], stops: [] })), ['narrow of straight 0']);
});

const mesh = (layout, style = 'real') => { const net = compile(layout); return { net, group: buildTrackMesh(net, style) }; };
/** How far from the centre line each rail of a straight line laid along +x is drawn: the middle of each rail's own mesh there. */
function railsAt(group, x) {
  const out = new Set();
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.material.color.getHex() !== 0x5d4a40) return;
    const p = o.geometry.attributes.position, i = o.geometry.index, zs = [];
    for (let t = 0; t < i.count; t += 6) {
      const k = [0, 1, 2, 3, 4, 5].map(n => i.getX(t + n)), xs = k.map(n => p.getX(n));
      if (Math.min(...xs) <= x && Math.max(...xs) >= x) zs.push(...k.map(n => p.getZ(n)));
    }
    if (zs.length) out.add(((Math.min(...zs) + Math.max(...zs)) / 2).toFixed(3));
  });
  return [...out].map(Number).sort((a, b) => a - b);
}
test('each gauge has its own pair of rails, and shorter sleepers where there is only narrow', () => {
  for (const [gauge, rails, sleeper] of [['standard', [-0.718, 0.717], 2.5], ['narrow', [-0.43, 0.43], 1.7], ['both', [-0.718, -0.43, 0.43, 0.717], 2.5]]) {
    const { group } = mesh({ runs: [{ gauge, pieces: 'BUF@b S16*3 BUF' }], stops: [] });
    const got = railsAt(group, 0.3);
    assert.equal(got.length, rails.length, `${gauge}: ${got}`);
    got.forEach((z, i) => assert.ok(Math.abs(z - rails[i]) < 0.002, `${gauge}: ${got}`));
    const sleepers = group.children.find(o => o.isInstancedMesh), m = new THREE.Matrix4(), size = new THREE.Vector3();
    sleepers.getMatrixAt(5, m); size.setFromMatrixScale(m);
    assert.ok(Math.abs(size.z * 2.5 - sleeper) < 1e-6, gauge);
  }
});
test('a gauge that has a choice at points has blades there; one that goes a single way runs through', () => {
  const { net } = mesh(LINE), sw = net.switches[0];
  assert.deepEqual(sw.gauges, ['narrow']);
  assert.equal(sw.blades.meshes.length, 4);                    // two blades, each a rail and its bright top
  const four = mesh({ ...LINE, legGauge: {} }).net.switches[0];           // four rails both ways
  assert.deepEqual(four.gauges, ['standard', 'narrow']);
  assert.equal(four.blades.meshes.length, 8);
});
test('an open narrow blade stands inside its stock rail at the tip and meets its own rail at the heel', () => {
  const { net } = mesh({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16:a NSW36L:p BUF' }, { from: 'p.branch', gauge: 'narrow', pieces: 'BUF' }], stops: [] });
  const sw = net.switches[0], toe = segFrame(sw.legs.straight[0], 0, 1, {});
  assert.equal(sw.state, 'straight');                          // so the branch's blade, on the right, is the open one
  const p = sw.blades.meshes[3].geometry.attributes.position, at = i => new THREE.Vector3().fromBufferAttribute(p, i).sub(toe.pos).dot(toe.side) + 0.03;
  assert.ok(Math.abs(at(0) - (0.4305 - 0.14)) < 1e-3, `tip ${at(0)}`);
  const heel = segFrame(sw.legs.branch[0], sw.bladeM, 1, {}), end = new THREE.Vector3().fromBufferAttribute(p, p.count - 2).sub(heel.pos).dot(heel.side) + 0.03;
  assert.ok(Math.abs(end - 0.4305) < 1e-3, `heel ${end}`);
});
test('an open standard blade is drawn right too where only one of the ways has narrow rails', () => {
  const { net } = mesh({ runs: [{ gauge: 'both', pieces: 'BUF@b S16:a SW104L:p BUF' }, { from: 'p.branch', pieces: 'BUF' }], legGauge: { 'p.branch': 'standard' }, stops: [] });
  const sw = net.switches[0], toe = segFrame(sw.legs.straight[0], 0, 1, {});
  assert.deepEqual(sw.gauges, ['standard']);
  const tip = new THREE.Vector3().fromBufferAttribute(sw.blades.meshes[3].geometry.attributes.position, 0).sub(toe.pos).dot(toe.side) + 0.03;
  assert.ok(Math.abs(tip - (0.7175 - 0.14)) < 1e-3, `tip ${tip}`);
});
test('narrow points: the crossing is found beyond the short branch, and no sleeper lies across another', () => {
  const { net, group } = mesh(TEST_LINE), sw = net.switches.find(x => x.id === 'split');
  const legM = sw.legs.branch.reduce((sum, seg) => sum + seg.len, 0);
  assert.ok(Math.abs(sw.frogs.narrow[1]) >= GAUGE_M.narrow && sw.frogs.narrow[2] > legM, String(sw.frogs.narrow));
  // The middle, the way it lies and the half length of every sleeper near the points.
  const at = segFrame(sw.legs.straight[0], 5, 1, {}).pos, m = new THREE.Matrix4(), near = [];
  for (const o of group.children.filter(x => x.isInstancedMesh)) for (let i = 0; i < o.count; i++) {
    o.getMatrixAt(i, m);
    const pos = new THREE.Vector3().setFromMatrixPosition(m), z = new THREE.Vector3().setFromMatrixColumn(m, 2);
    if (pos.distanceTo(at) < 9) near.push({ pos, half: z.length() * 1.25, along: z.normalize() });
  }
  assert.ok(near.length > 20);
  const spots = s => Array.from({ length: 21 }, (_, i) => s.pos.clone().addScaledVector(s.along, s.half * (i / 10 - 1)));
  for (const a of near) for (const b of near) if (a !== b) for (const p of spots(a)) {
    const d = p.sub(b.pos), on = d.dot(b.along);
    assert.ok(Math.abs(on) > b.half || d.addScaledVector(b.along, -on).length() > 0.2, 'two sleepers foul');
  }
});
test('a changer\'s guides run just inside the wheels all along the strip, and nothing stands in a wheel\'s way', () => {
  // The usual wheel of generators/INSTRUCTIONS.md as built: flange from 0.635 to 0.665 m, tread on to 0.77, rim to 0.791.
  const INNER = 0.635, OUTER = 0.791, HIGH = 0.03;      // and how high over the rail top to look
  for (const style of ['real', 'brick']) for (const R of [0.35, 0.99]) {
    const { net, group } = mesh(LINE, style), seg = net.segments.find(s => s.changer), f = segFrame(seg, 0, 1);
    group.updateMatrixWorld(true);
    const bars = [];
    group.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.geometry.type === 'BoxGeometry') bars.push({ half: ['width', 'height', 'depth'].map(k => o.geometry.parameters[k] / 2), to: o.matrixWorld.clone().invert() }); });
    const p = new THREE.Vector3();
    const barAt = (along, x) => {
      segFrame(seg, along * seg.len, 1, f);
      p.copy(f.pos).addScaledVector(f.side, x).y += RAIL_TOP + HIGH;
      return bars.some(({ half, to }) => { const q = p.clone().applyMatrix4(to).toArray(); return q.every((c, i) => Math.abs(c) <= half[i]); });
    };
    const reach = Math.sqrt((R + 0.025) ** 2 - (R - HIGH) ** 2);      // how far fore and aft of the axle the flange is, so high
    for (let k = 0.01; k < 1; k += 0.02) for (const side of [-1, 1]) {
      const inBy = SLIDE_M * slideAt('narrow', k), what = `${style}, ${k.toFixed(2)} along, side ${side}`;
      for (let x = INNER; x <= OUTER; x += 0.004) for (const z of [-reach, 0, reach])
        assert.ok(!barAt(Math.min(1, Math.max(0, k + z / seg.len)), side * (x - inBy)), `a bar in the way of a wheel: ${what}, ${(x - inBy).toFixed(3)} m out`);
      assert.ok(barAt(k, side * (INNER - inBy - 0.035)), `no guide by the wheel: ${what}`);
    }
  }
});
test('narrow-only track is on a narrower bed', () => {
  for (const [gauge, wide] of [['standard', 5.5], ['both', 5.5], ['narrow', 3.6]]) {
    const bed = mesh({ runs: [{ gauge, pieces: 'BUF@b S16*3 BUF' }], stops: [] }).group.children.find(o => o.isMesh && o.material.color.getHex() === 0x8d8478);
    const size = new THREE.Box3().setFromBufferAttribute(bed.geometry.attributes.position).getSize(new THREE.Vector3());
    assert.ok(Math.abs(size.z - wide) < 1e-5, `${gauge}: ${size.z}`);
  }
});

// --- signals ---
const NARROW_STOP = { ...TEST_LINE, stops: [{ name: 'Mine', type: 'halt', serves: ['light'], at: 'deep' }] };
/** The test line with its blocks, and trains on it as the game has them: signalled, and with their own drivers. */
function signalled(...at) {
  const track = buildTrack(NARROW_STOP), loc = locate(track, 'deep');
  const stops = [{ name: 'Mine', type: 'halt', serves: ['light'], seg: loc.seg, d: loc.d, pos: segFrame(loc.seg, loc.d, 1, {}).pos, lengthM: 10 }];
  loc.seg.stops.push(stops[0]);
  buildBlocks(track, locate(track, 'start'));
  const trains = at.map(([label, back]) => {
    const t = new Train(track, [stock(BOTH)], stops), where = locate(track, label, 5);
    t.service = 'light';
    t.place(back ? { ...where, dir: -where.dir } : where);
    return t;
  });
  for (const t of trains) t.update(0);
  return { track, trains, run: (seconds, look = () => {}) => { for (let i = 0; i < seconds * 20; i++) { for (const t of trains) t.update(0.05); look(); } } };
}
/** The blocks of a layout, for a train that starts at a label. */
const blocked = (layout, start) => { const track = buildTrack(layout); buildBlocks(track, locate(track, start)); return track; };
test('a connected stretch of narrow-only track is one plain block with no signal; four-rail track and the changer are signalled as ever', () => {
  const { track } = signalled(), fork = track.switches.find(x => x.id === 'fork');
  const narrow = track.segments.filter(seg => narrowOnly(seg) && seg.sw !== fork), [first] = narrow;
  assert.ok(narrow.length > 15 && narrow.some(seg => seg.sw?.id === 'split' && seg.leg === 'branch'));
  assert.equal(first.block.kind, 'plain');
  for (const seg of narrow) assert.equal(seg.block, first.block, seg.piece);
  assert.deepEqual(new Set(first.block.segs), new Set(narrow));
  // The narrow way through the mixed points belongs to the points.
  for (const seg of fork.legs.branch) assert.ok(!seg.block && blockFor(seg) === fork.block);
  assert.ok(track.signals.length && track.signals.every(sig => !narrowOnly(sig.seg) && sig.protects !== first.block));
  assert.ok(track.segments.every(seg => !narrowOnly(seg) || (!seg.sig && !seg.sigBack)));
  for (const seg of track.segments) if (!narrowOnly(seg)) assert.ok(seg.block && seg.block !== first.block, seg.piece);
});
test('no signal stands where narrow-only track begins straight from a changer, nor where it ends', () => {
  for (const track of [blocked(STRIP, 'std'), blocked(FOUR, 'mine')]) {
    const narrow = track.segments.filter(narrowOnly);
    assert.ok(narrow.every(seg => seg.block && seg.block === narrow[0].block));
    assert.deepEqual(track.signals, []);
  }
});
test('two stretches of narrow-only track that nothing narrow-only joins are two blocks', () => {
  const track = blocked({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*4 S16:one' }, { from: 'one.b', gauge: 'both', pieces: 'S16*4 S16:mid' }, { from: 'mid.b', gauge: 'narrow', pieces: 'S16:two S16*4 BUF' }], stops: [] }, 'one');
  const [one, two] = ['one', 'two'].map(l => track.labels[l].at.seg.block);
  assert.ok(one && two && one !== two);
});
test('narrow lines that cross are one stretch; where a standard line crosses one, the crossing is a block of its own and the stretch still one', () => {
  const cross = gauge => blocked({ runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*8 S16:one S16*8 S16:end BUF' }, { at: [136, -160, 90], gauge, pieces: 'BUF@b S16*8 S16:two S16*8 BUF' }], crossings: [['one', 'two']], stops: [] }, 'one');
  const both = cross('narrow'), [x] = both.crossings;
  assert.ok(x.segs.length > 1 && !x.block && both.blocks.length === 1);
  const mixed = cross('standard'), y = mixed.crossings[0], mine = y.segs.filter(narrowOnly);
  assert.ok(mine.length && y.segs.length > mine.length && y.block.kind === 'points');
  for (const seg of mine) assert.equal(blockFor(seg), y.block);
  const rest = mixed.segments.filter(seg => narrowOnly(seg) && !seg.crossing);
  assert.ok(rest.every(seg => seg.block === rest[0].block && seg.block.kind === 'plain'));
});
test('the auto-driver goes from the standard road to the narrow one, and back, and no signal holds it', () => {
  const been = new Set(), out = signalled(['std']), t = out.trains[0];
  out.run(300, () => { for (const seg of t.standsOn()) been.add(seg.sw ? `${seg.sw.id}.${seg.leg}` : seg); });
  assert.ok(been.has('fork.branch') && been.has(out.track.labels.deep.at.seg));
  assert.equal(t.derailed, null);
  assert.equal(t.vehicles[0].userData.gauge, 'narrow');
  // Stood facing the other way, for the way back: to the buffers of the standard road.
  const home = signalled(['deep', true]), b = home.trains[0];
  home.run(300);
  assert.equal(b.derailed, null);
  assert.equal(b.vehicles[0].userData.gauge, 'standard');
  assert.equal(b.status, 'end of the line');
  assert.ok(b.path.at(-1).seg.piece === 'BUF' && b.standsOn().includes(home.track.labels.start.at.seg));
});
test('a train on the narrow way through points that standard gauge uses has the points: another waits, then goes', () => {
  const { track, trains: [a, b], run } = signalled(['bend'], ['std']), sw = track.switches.find(x => x.id === 'fork');
  a.auto = false; a.brake = 1;                                 // standing with its tail still on the branch
  a.place({ seg: sw.legs.branch.at(-1), d: sw.legs.branch.at(-1).len - 1, dir: 1 }); a.update(0);
  assert.equal(sw.block.owner, a);
  run(120);
  assert.ok(b.speed < 0.05 && b.waiting && b.standsOn().every(seg => seg.sw !== sw && seg.gauge === 'both'), 'it waits short of the points');
  // Once it is right off them they are the others' again, though it still has the narrow road: a train going straight on goes.
  sw.mode = 'straight'; b.reroute();
  a.place(locate(track, 'bend', 5)); a.update(0);
  run(120);
  assert.ok(a.standsOn().every(narrowOnly) && b.standsOn().includes(track.labels.stub.at.seg), 'and goes on once they are clear');
});
/** Never two of these trains on one stretch of narrow-only track, nor on one piece of any. */
const apart = trains => () => {
  const on = trains.map(t => t.standsOn());
  assert.ok(on.filter(segs => segs.some(seg => seg.block && narrowOnly(seg))).length < 2, 'two trains on the narrow track');
  assert.equal(new Set(on.flat()).size, on.flat().length, 'two trains on one piece of track');
};
test('a second train is held before narrow-only track that another is on, short of the points, and goes in when it has left', () => {
  const { track, trains: [a, b], run } = signalled(['bend'], ['std']), sw = track.switches.find(x => x.id === 'fork');
  a.auto = false; a.brake = 1;
  assert.equal(track.labels.bend.at.seg.block.owner, a, 'found standing there, it has the stretch from the start');
  run(200, apart([a, b]));
  assert.ok(b.waiting && b.speed < 0.05 && b._blocker === a && b.standsOn().every(seg => seg.gauge === 'both' && seg.sw !== sw));
  assert.equal(sw.block.owner, null, 'and it does not hold the points meanwhile');
  a.place(locate(track, 'start', 8)); a.update(0);
  run(200, apart([a, b]));
  assert.ok(b.standsOn().every(narrowOnly) && track.labels.bend.at.seg.block.owner === b);
});
test('the same straight off a changer, with no points or signal between, for either driver', () => {
  for (const auto of [true, false]) {
    const track = blocked(STRIP, 'std'), start = track.segments.find(narrowOnly), end = track.segments.filter(narrowOnly).at(-2);
    const [a, b] = [[end, end.len], [track.labels.std.at.seg, 0]].map(([seg, d]) => { const t = new Train(track, [stock(BOTH)], []); t.place({ seg, d, dir: 1 }); t.auto = false; t.update(0); return t; });
    a.brake = 1; b.auto = auto; b.throttle = 0.2;
    for (let i = 0; i < 4000; i++) { for (const t of [a, b]) t.update(0.05); apart([a, b])(); }
    assert.ok(b.waiting && !b.derailed && b.standsOn().every(seg => !narrowOnly(seg)), b.status);
    const e = b.path.find(x => x.seg === start);
    assert.ok(e.s0 - b.s > 8 && e.s0 - b.s < 14, `${e.s0 - b.s} m short`);
  }
});
test('one train alone is driven in over the points, right down the narrow road and out again backwards', () => {
  const { track, trains: [t], run } = signalled(['std']), stretch = track.labels.bend.at.seg.block, been = new Set(), fork = track.switches.find(x => x.id === 'fork');
  fork.mode = 'branch';
  t.auto = false;
  const look = () => { for (const seg of t.standsOn()) been.add(seg); t.throttle = Math.abs(t.speed) < 2 ? 0.3 : 0; };
  run(400, look);
  assert.ok(been.has(track.labels.deepEnd.at.seg) && t.speed === 0 && !t.derailed);
  t.dir = -1;
  run(400, look);
  assert.ok(!t.derailed && t.standsOn().includes(track.labels.start.at.seg), t.status);
  assert.equal(t.vehicles[0].userData.gauge, 'standard');
  // Backed right through and standing clear with the reverser still back, it holds neither the narrow road nor
  // the points: not from behind (it kept every block it had backed through, until it next went forward), and
  // nothing ahead is asked for by a train that is backing (it asked for 150 m of the road it was leaving).
  assert.ok(t.backing && stretch.owner === null && fork.block.owner === null && !t.owned.has(stretch) && !t.claims.size, 'backed out, it gives the narrow road up');
});
test('narrow-only points straight off a changer are one stretch with both their roads, and hold one train', () => {
  const layout = { runs: [{ pieces: 'BUF@b S16*7 S16:std' }, { from: 'std.b', gauge: 'both', pieces: 'CH16:ch' },
    { from: 'ch.b', gauge: 'narrow', pieces: 'NSW36R:pts S16*5 S16:one BUF' }, { from: 'pts.branch', gauge: 'narrow', pieces: 'S16*5 S16:two BUF' }], stops: [] };
  const track = blocked(layout, 'std'), narrow = track.segments.filter(narrowOnly), [pts] = track.switches;
  assert.ok(narrow.length > 12 && narrow[0].block.kind === 'plain' && narrow.every(seg => seg.block === narrow[0].block), 'one block for the points and both roads');
  // One train stands with its tail on the points, on the straight road; another, the lever to the branch, is held off them.
  const [a, b] = [[locate(track, 'one'), 1], [locate(track, 'std'), 1]].map(([at]) => { const t = new Train(track, [stock(BOTH)], []); t.auto = false; t.place(at); t.update(0); return t; });
  a.place({ seg: pts.legs.straight.at(-1), d: pts.legs.straight.at(-1).len, dir: 1 }); a.update(0); a.brake = 1;
  pts.mode = 'branch'; b.reroute();
  for (let i = 0; i < 4000; i++) { b.throttle = Math.abs(b.speed) < 2 ? 0.3 : 0; for (const t of [a, b]) t.update(0.05); apart([a, b])(); }
  assert.ok(b._blocker === a && !b.derailed && b.standsOn().every(seg => !narrowOnly(seg)), b.status);
});
test('a train backed a long way over standard track holds what it stands in and what it backs towards, not what it has backed through nor anything ahead', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*20 S16:low S16*150 S16:high S16*20 BUF' }], stops: [] });
  buildBlocks(track, locate(track, 'low'), [], 150);
  const all = new Set(track.segments.map(seg => seg.block)), t = new Train(track, [stock(STD)], []);
  assert.ok(all.size >= 6 && !all.has(undefined));
  t.auto = false; t.place(locate(track, 'high')); t.update(0);
  t.dir = -1;
  let most = 0;
  for (let i = 0; i < 12000 && !t.standsOn().includes(track.labels.low.at.seg); i++) { t.throttle = Math.abs(t.speed) < 8 ? 0.5 : 0; t.update(0.05); most = Math.max(most, t.owned.size); }
  assert.ok(t.standsOn().includes(track.labels.low.at.seg) && !t.derailed && t.backing, t.status);
  assert.ok(most <= 4 && t.owned.size <= 3, `${most} blocks held at once, ${t.owned.size} at the end, of ${all.size}`);
  assert.ok(track.labels.high.at.seg.block.owner === null && !t.claims.size, 'where it began is free again, and nothing ahead is asked for');
});
/** The long standard line of the test above, with blocks: the last of them begins 32 m short of `high`. */
function longLine() {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*20 S16:low S16*150 S16:high S16*20 BUF' }], stops: [] });
  buildBlocks(track, locate(track, 'low'), [], 150);
  /** An engine under the player's hand, or (`towedBy`) a cut of wagons coupled to one as the yard couples them, its front so far from `high`. */
  const at = (alongM, n = 1, towedBy = null) => {
    const t = new Train(track, Array.from({ length: n }, () => stock(STD)), []);
    t.auto = false;
    if (towedBy) { t.unsignalled = true; t.towedBy = towedBy; towedBy.tows = [...towedBy.tows, t]; }
    t.place(locate(track, 'high', alongM)); t.update(0);
    return t;
  };
  return { track, at, last: track.labels.high.at.seg.block };
}
test('a train that begins to back hands back at once what it had asked for ahead', () => {
  const { at, last } = longLine(), t = at(-40);
  assert.notEqual(t.path[t._at(t.s)].seg.block, last);
  t.update(0.05);
  assert.ok(last.owner === t && t.claims.has(last), 'standing 8 m short of it with the reverser forward, it has the block ahead');
  t.dir = -1; t.update(0.05);
  assert.ok(t.backing && last.owner === null && !t.claims.size && !t.owned.has(last), 'the reverser back, it has not');
});
test('wagons coupled ahead of an engine that backs keep the block they stand in', () => {
  const { at, last } = longLine(), t = at(-40), wagons = at(-10, 3, t);
  assert.ok(wagons.standsOn().every(seg => seg.block === last) && t.standsOn().every(seg => seg.block !== last), 'the wagons in the block ahead of the engine');
  t.update(0.05);
  t.dir = -1;
  for (let i = 0; i < 40; i++) { t.update(0.05); assert.ok(last.owner === t && t.owned.has(last), `step ${i}: the block the wagons stand in is the engine's`); }
  // (It is by asking ahead as it does going forward that it has it: wagons hold no block of their own.)
  assert.ok(t.backing && t.claims.has(last));
  // Set down, they are the engine's no longer, and what it had asked for ahead is handed back.
  t.tows = []; t.update(0.05);
  assert.ok(last.owner === null && !t.owned.has(last) && !t.claims.size);
});
test('an engine that backs out of a block its coupled wagons still stand in has it still', () => {
  const { at, last } = longLine(), t = at(-25), wagons = at(-3, 3, t);
  assert.ok([t, wagons].every(x => x.standsOn().every(seg => seg.block === last)), 'engine and wagons in one block, the wagons in front');
  t.dir = -1;
  // (On the step its front leaves the block it is nobody's until the engine's next turn, when it is asked for
  // again as a block ahead: a known gap, see known-gaps on wagons. Never another train's, never free for longer.)
  let out = 0, free = 0;
  for (let i = 0; i < 2000 && wagons.standsOn().some(seg => seg.block === last); i++) {
    t.throttle = Math.abs(t.speed) < 2 ? 0.3 : 0;
    const was = t.s; t.update(0.05); wagons.s += t.s - was; wagons.update(0);       // (the yard carries what is coupled as far as the train went)
    free = last.owner === null ? free + 1 : 0;
    assert.ok(last.owner === t || free === 1, `step ${i}: the block the wagons stand in is the engine's`);
    out += t.standsOn().every(seg => seg.block !== last);
  }
  assert.ok(out > 20 && last.owner === t && t.backing && !t.derailed, `${out} steps with the engine out of the block and its wagons in it`);
});
test('backing on to narrow-only track that another train is on is held too', () => {
  const track = blocked(STRIP, 'std'), end = track.segments.filter(narrowOnly).at(-2);
  const [a, b] = [[end, end.len, 1], [track.labels.std.at.seg, 0, -1]].map(([seg, d, dir]) => { const t = new Train(track, [stock(BOTH)], []); t.auto = false; t.place({ seg, d, dir }); t.update(0); return t; });
  a.brake = 1; b.dir = -1;
  for (let i = 0; i < 4000; i++) { b.throttle = Math.abs(b.speed) < 2 ? 0.3 : 0; for (const t of [a, b]) t.update(0.05); apart([a, b])(); }
  assert.ok(b.standsOn().every(seg => !narrowOnly(seg)) && b._blocker === a, b.status);
});
test('a gauge changer has a 10 km/h board at each end, in either style of signals, and limits nothing', () => {
  for (const style of ['lights', 'semaphore']) {
    const track = buildTrack(LINE);
    buildBlocks(track, locate(track, 'std'));
    const boards = buildSignals(track, null, [], style).userData.boards.filter(b => b.seg.changer);
    assert.deepEqual(boards.map(b => [b.d === 0 ? 0 : 1, b.dir, b.mph]), [[0, 1, 5], [1, -1, 5]], style);
  }
  assert.equal(curveLimit(compile(LINE).segments.find(s => s.changer)), Infinity);
});

// --- the wheels themselves (schema 1.5.0) ---
/** A vehicle built as its pack would be, its model turned as the loader turns it: two axles `base` apart, and a guide each side 2.5 m ahead of the middle, in a truck of its own if `truck`. */
function sliding({ base = 3.4, lengthM = 7.5, truck = false } = {}) {
  const model = new THREE.Group(), node = (name, x, y, z, parent = model) => { const o = new THREE.Group(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
  const wheelsets = [base / 2, -base / 2].map((zM, i) => {
    const name = `wheelset_${i + 1}`, axle = node(name, 0, 0.35, zM);
    node(`${name}_l`, 0.7, 0, 0, axle); node(`${name}_r`, -0.7, 0, 0, axle);
    return { node: name, zM, radiusM: 0.35 };
  });
  node('guide_l', 0.1, 0.3, 2.5); node('guide_r', -0.1, 0.3, 2.5);
  model.rotation.y = Math.PI / 2;
  return buildPackVehicle({ id: 'test-sliding', kind: 'train', train: {
    lengthM, gaugesM: BOTH, wheelsets, restsOnZM: [base / 2, -base / 2],
    gaugeParts: [{ node: 'guide_l', side: 'l', zM: 2.5 }, { node: 'guide_r', side: 'r', zM: 2.5 }],
    ...(truck && { trucks: [{ name: 'feelers', restsOnZM: [2.5, 2.5], nodes: ['guide_l', 'guide_r'] }] }),
  } }, model);
}
function standing(vehicle, layout, label, back = false) {
  const track = buildTrack(layout), t = new Train(track, [vehicle], []), loc = locate(track, label, 0);
  t.unsignalled = true; t.auto = false;
  t.place(back ? { ...loc, dir: -loc.dir } : loc);
  t.update(0);
  return t;
}
/** How far in towards the middle a part stands, in slides (0 as built, 1 at narrow gauge). */
const inBy = (v, name) => { const at = name.includes('guide') ? 0.1 : 0.7, x = v.userData.model.getObjectByName(name).position.x; return (at - (name.endsWith('_l') ? x : -x)) / 0.287; };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what}: ${a}, not ${b}`);
const PARTS = { wheelset_1: 1.7, wheelset_2: -1.7, guide: 2.5 };

test('each wheel is moved in 0.287 m by the strip, and back out by it, the leading axle first', () => {
  for (const truck of [false, true]) {
    const v = sliding({ truck }), t = standing(v, STRIP, 'std');
    const all = want => { for (const p of Object.keys(PARTS)) for (const s of ['_l', '_r']) near(inBy(v, p + s), want, p + s); };
    const byPlace = () => {
      const { s0, seg } = strip(t);
      for (const [p, z] of Object.entries(PARTS)) for (const s of ['_l', '_r'])
        near(inBy(v, p + s), Math.min(1, Math.max(0, (middle(t, v) + z - s0) / seg.len)), p + s);
    };
    all(0);
    run(t, 2, () => middle(t, v) >= strip(t).s0 + 1, byPlace);
    t.speed = 0; t.update(0.05);
    byPlace();
    assert.ok(inBy(v, 'wheelset_1_l') > 0.5 && inBy(v, 'wheelset_2_l') === 0, 'stopped on the strip: the leading axle part-way, the other not begun');
    run(t, 2, tailOver, byPlace);
    all(1);
    t.dir = -1;
    run(t, -2, () => t.s < strip(t).s0, byPlace);
    all(0);
  }
});

test('the same for a vehicle put on the other way about: its leading axle is the first to come out', () => {
  const v = sliding(), t = standing(v, LINE, 'deep', true);
  near(inBy(v, 'wheelset_1_l'), 1, 'stood on narrow track'); near(inBy(v, 'guide_r'), 1, 'its guides too');
  run(t, 2, () => middle(t, v) >= strip(t).s0 + 1);
  assert.ok(inBy(v, 'wheelset_1_l') < 0.5);
  near(inBy(v, 'wheelset_2_l'), 1, 'the other not begun');
  run(t, 2, tailOver);
  near(inBy(v, 'wheelset_2_r'), 0, 'standard again');
});

test('an axle past the strip before the middle of a long vehicle has reached it stays in', () => {
  const v = sliding({ base: 12, lengthM: 14 }), t = standing(v, STRIP, 'std');
  let seen = 0;
  run(t, 2, tailOver, () => {
    const { s0, seg } = strip(t), mid = middle(t, v);
    if (mid + 6 > s0 + seg.len) near(inBy(v, 'wheelset_1_l'), 1, 'leading');
    if (mid - 6 < s0) near(inBy(v, 'wheelset_2_l'), 0, 'trailing');
    if (mid + 6 > s0 + seg.len && mid < s0) seen++;
  });
  assert.ok(seen > 5);
});

// Four rails on both sides of the changer: a vehicle may come to either end of it already set as it will leave the other.
const FOUR = { runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*6 S16:mine' }, { from: 'mine.b', gauge: 'both', pieces: 'S16*6 S16:near CH16:ch S16*6 S16:far S16*4 BUF' }], stops: [] };
/** Every wheel and guide stands where this gauge has it. */
const allIn = (v, want, what) => { for (const p of Object.keys(PARTS)) for (const s of ['_l', '_r']) near(inBy(v, p + s), want, `${p}${s} ${what}`); };
test('a vehicle that comes on to the strip set as it will leave it keeps its wheels where they are: standard, from the narrow end', () => {
  for (const base of [3.4, 12]) for (const back of [false, true]) {            // backed over it, and driven over it nose first
    const v = sliding({ base, lengthM: base + 4 }), t = standing(v, FOUR, 'far', back), way = back ? 1 : -1;
    const stays = what => { assert.equal(v.userData.gauge, 'standard', what); assert.equal(v.userData.slide, 0, what); allIn(v, 0, what); };
    stays('stood on four rails');
    t.dir = way;
    const gone = () => (way > 0 ? tailOver(t) : t.s < strip(t).s0);
    run(t, 2 * way, gone, () => stays('going over'));
    // Once off it, it is like any other that comes to the standard end: it changes.
    t.dir = -way;
    run(t, -2 * way, () => (way > 0 ? t.s < strip(t).s0 : tailOver(t)));
    assert.equal(v.userData.gauge, 'narrow'); allIn(v, 1, 'and back over it');
  }
});
test('the same set narrow, from four rails at the standard end', () => {
  for (const base of [3.4, 12]) for (const back of [false, true]) {
    const v = sliding({ base, lengthM: base + 4 }), t = standing(v, FOUR, 'mine', back), way = back ? -1 : 1;
    const stays = what => { assert.equal(v.userData.gauge, 'narrow', what); assert.equal(v.userData.slide, 1, what); allIn(v, 1, what); };
    stays('stood on narrow track');
    t.dir = way;
    // (The strip comes into its route only as it draws near.)
    run(t, 2 * way, () => strip(t) && (way > 0 ? tailOver(t) : t.s < strip(t).s0), () => stays('going over'));
    t.dir = -way;
    run(t, -2 * way, () => (way > 0 ? t.s < strip(t).s0 : tailOver(t)));
    assert.equal(v.userData.gauge, 'standard'); allIn(v, 0, 'and back over it');
  }
});
test('stopped on the strip and taken out the way it came, such a vehicle is still set as it was, and is held to rails of that gauge', () => {
  for (const past of [0.2, 0.8, 1.2]) {                                        // how far over its middle gets
    const v = sliding(), t = standing(v, FOUR, 'far', true), stays = () => { assert.equal(v.userData.gauge, 'standard'); allIn(v, 0, `${past}`); };
    run(t, 2, () => middle(t, v) >= strip(t).s0 + past * strip(t).seg.len, stays);
    t.dir = -1;
    run(t, -2, () => t.s < strip(t).s0, stays);
    assert.ok(t._setsAtEnd(-1).every(g => g === 'standard'));
  }
  // Narrow track beyond the four rails at the narrow end is not there for one set standard, on the strip or off it.
  const v = sliding(), t = standing(v, { runs: [{ gauge: 'both', pieces: 'BUF@b S16*6 CH16:ch S16*3 S16:far S16*4 S16:last' }, { from: 'last.b', gauge: 'narrow', pieces: 'S16*6 BUF' }], stops: [] }, 'far', true);
  run(t, 2, () => middle(t, v) >= strip(t).s0 + 1);
  const onlyFour = () => assert.ok(t.path.every(e => !narrowOnly(e.seg)), 'a way back on to narrow track');
  onlyFour();
  t.dir = -1;
  for (let i = 0; i < 400; i++) { t.speed = -2; t.update(0.05); onlyFour(); }
  assert.ok(t.speed === 0 && !t.derailed);
});

test('a wheel that has slid still turns, on the axle it slides on', () => {
  const v = sliding(), t = standing(v, STRIP, 'std');
  run(t, 2, tailOver);
  const [w] = v.userData.wheels;
  assert.ok(w.angle > 1 && w.node.rotation.x === w.angle);
  assert.deepEqual([w.node.position.x, w.node.getObjectByName('wheelset_1_l').position.y], [0, 0]);
});

// --- tunnels ------------------------------------------------------------------
const STANDARD_BORE = { half: 3.2, spring: 4.6, crown: 6.5 }, SMALL_BORE = { half: 2.25, spring: 3.4, crown: 5.4 };

test('a narrow-only segment is tunnelled with a smaller bore, any other with the standard one', () => {
  assert.deepEqual(boreFor({}), STANDARD_BORE);
  assert.deepEqual(boreFor({ gauge: 'both' }), STANDARD_BORE);
  assert.deepEqual(boreFor({ gauge: 'narrow' }), SMALL_BORE);
});
test('the standard bore keeps the shape it has always had', () => {
  const was = [[3.2, 0], [3.2, 4.6], [2.304, 5.9], [0, 6.5]], now = boreProfile(boreFor({}));
  assert.equal(now.length, was.length);
  now.forEach((at, i) => at.forEach((v, k) => assert.ok(Math.abs(v - was[i][k]) < 1e-9, `point ${i} is ${at}`)));
});

const testScene = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8')).scene;
/** The test scene's line with its hill, and the tunnel built through it. */
function tunnelled(terrain = testScene.terrain, layout = TEST_LINE) {
  const track = buildTrack(layout), ground = makeGround(track, [], terrain);
  return { track, ground, group: buildTunnels(track, ground) };
}
/** Points every 0.1 m along some segments, to find where a point lies across the track. */
const centreline = segs => segs.flatMap(seg => Array.from({ length: Math.ceil(seg.len * 10) + 1 }, (_, i) => segFrame(seg, Math.min(i / 10, seg.len), 1, {})));
/** How far to the side of the track and how high over its datum a point is; null past the ends of the line given. */
function offTrack(line, p) {
  let best = Infinity, f;
  for (const q of line) { const d = (p.x - q.pos.x) ** 2 + (p.z - q.pos.z) ** 2; if (d < best) { best = d; f = q; } }
  const dx = p.x - f.pos.x, dz = p.z - f.pos.z;
  return Math.abs(dx * f.tan.x + dz * f.tan.z) > 0.2 ? null : { x: Math.abs(dx * f.side.x + dz * f.side.z), y: p.y - f.pos.y };
}
/** The made lining: the meshes of a tunnel drawn in soot. */
const liningOf = group => group.children.filter(o => o.material.color.getHex() === 0x2b2624);
/** The size of the made lining as measured across the track. */
function lining(group, line) {
  let half = 0, crown = 0;
  const p = new THREE.Vector3();
  for (const m of liningOf(group)) {
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) {
      const at = offTrack(line, p.fromBufferAttribute(a, i));
      if (at) { half = Math.max(half, at.x); crown = Math.max(crown, at.y); }
    }
  }
  return { half, crown };
}
const onBend = track => track.segments.filter(s => s.piece === 'NR36L');

test('the test scene has a tunnel over the narrow curve, clear of the changer and of every buffer', () => {
  const { track, ground } = tunnelled(), g = {};
  const under = (seg, d) => { const p = segFrame(seg, d, 1, {}).pos; return { tunnel: ground.at(p.x, p.z, g).tunnel, hill: ground.bump(p.x, p.z) }; };
  for (const seg of onBend(track)) for (const d of [0, seg.len / 2, seg.len]) assert.ok(under(seg, d).tunnel, `the curve is not all in the tunnel at ${d} m`);
  for (const seg of track.segments) {
    for (let d = 0; d <= seg.len; d += 0.5) if (under(seg, d).tunnel) assert.ok(narrowOnly(seg), `${seg.piece} with standard rails is in the tunnel`);
    for (const d of [0, seg.len]) {
      if (seg.changer || seg.piece === 'BUF') assert.ok(under(seg, d).hill < 0.5, `${seg.piece} is under the hill`);
    }
  }
});

test('the lining made over narrow-only track is the narrow bore, and over standard track the old one', () => {
  const narrow = tunnelled(), small = lining(narrow.group, centreline(narrow.track.segments.filter(narrowOnly)));
  // (A lining is straight between places up to 2 m apart, so on a curve of radius 36 it stands a few cm off.)
  assert.ok(Math.abs(small.half - SMALL_BORE.half) < 0.05, `half width ${small.half}`);
  assert.ok(Math.abs(small.crown - SMALL_BORE.crown) < 0.01, `crown ${small.crown}`);
  const std = tunnelled({ hills: [{ near: 'mid', radiusM: 60, heightM: 30 }] }, { runs: [{ pieces: 'BUF@b S16*30 S16:mid S16*30 BUF' }], stops: [] });
  const big = lining(std.group, centreline(std.track.segments));
  assert.ok(Math.abs(big.half - STANDARD_BORE.half) < 0.01, `half width ${big.half}`);
  assert.ok(Math.abs(big.crown - STANDARD_BORE.crown) < 0.01, `crown ${big.crown}`);
});

test('Brass Halcyon, as built, stays inside the narrow bore all round a radius-36 curve', async () => {
  const dir = new URL('../packs/train-loco-gyro/', import.meta.url);
  const meta = JSON.parse(fs.readFileSync(new URL('manifest.json', dir), 'utf8')), glb = fs.readFileSync(new URL(meta.files.model, dir));
  const model = (await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')).scene;
  model.rotation.y = Math.PI / 2;                                            // as the engine loads it
  const track = buildTrack(TEST_LINE), v = buildPackVehicle(meta, model), t = new Train(track, [v], []);
  t.unsignalled = true; t.auto = false;
  const run = track.segments.filter(narrowOnly), bend = onBend(track), line = centreline(run);
  const stand = (seg, d) => { t.place({ seg, d, dir: 1 }, 0); t.update(0); v.updateMatrixWorld(true); };
  stand(bend[2], 0);                                                          // its wheels and guides in, as on narrow track
  assert.equal(v.userData.gauge, 'narrow');
  // One vertex from every 3 cm cube of the car, in the car's own space (it is rigid).
  const some = new Map(), back = v.matrixWorld.clone().invert(), p = new THREE.Vector3();
  v.traverse(o => {
    if (!o.isMesh) return;
    const a = o.geometry.attributes.position, m = back.clone().multiply(o.matrixWorld);
    for (let i = 0; i < a.count; i++) {
      p.fromBufferAttribute(a, i).applyMatrix4(m);
      some.set(`${Math.round(p.x / 0.03)},${Math.round(p.y / 0.03)},${Math.round(p.z / 0.03)}`, p.clone());
    }
  });
  // The least room between a vertex and the lining's cross-section, negative outside it.
  const profile = boreProfile(SMALL_BORE);
  const room = ({ x, y }) => {
    let near = Infinity, inside = true;
    for (let i = 1; i < profile.length; i++) {
      const [ax, ay] = profile[i - 1], [bx, by] = profile[i], lx = bx - ax, ly = by - ay;
      const k = THREE.MathUtils.clamp(((x - ax) * lx + (y - ay) * ly) / (lx * lx + ly * ly), 0, 1);
      near = Math.min(near, Math.hypot(x - ax - k * lx, y - ay - k * ly));
      if (lx * (y - ay) - ly * (x - ax) < 0) inside = false;
    }
    return inside ? near : -near;
  };
  // The lining as it is made, which on a curve is flat panels standing a little off that cross-section.
  const panels = [];
  for (const m of liningOf(tunnelled().group)) {
    const a = m.geometry.attributes.position, index = m.geometry.index;
    for (let i = 0; i < index.count; i += 3) panels.push(new THREE.Triangle(...[0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(a, index.getX(i + k)))));
  }
  const on = new THREE.Vector3(), tight = [];
  let least = Infinity;
  for (let i = run.indexOf(bend[0]) - 1; i <= run.indexOf(bend.at(-1)) + 1; i++) {
    for (let d = 0; d < run[i].len; d += 1) {
      stand(run[i], d);
      for (const q of some.values()) {
        const at = offTrack(line, p.copy(q).applyMatrix4(v.matrixWorld));
        if (!at) continue;
        const spare = room(at);
        least = Math.min(least, spare);
        if (spare < 0.4 && at.y > 0.5) tight.push(p.clone());      // close enough to look at the panels themselves (not the floor's edge)
      }
    }
  }
  assert.ok(least >= 0.25, `${least.toFixed(3)} m of room`);
  // And from the panels themselves, at the places that come near (those in the tunnel).
  let drawn = Infinity;
  const near = panels.map(t => ({ t, c: t.getMidpoint(new THREE.Vector3()), r: Math.max(t.a.distanceTo(t.b), t.b.distanceTo(t.c), t.c.distanceTo(t.a)) }));
  for (const q of tight) for (const { t, c, r } of near) if (c.distanceTo(q) < r + 0.4) drawn = Math.min(drawn, t.closestPointToPoint(q, on).distanceTo(q));
  assert.ok(tight.length > 0 && drawn >= 0.25 && drawn < 0.4, `${drawn.toFixed(3)} m from the lining`);
  // The portals' slabs too, all along the narrow road: in the open beside a mouth the lining says nothing of them.
  // (The nearest is a wall some 1.75 m from the middle of the road outside the near mouth: 0.27 m from the car.)
  const walls = tunnelled().group.children.filter(o => o.geometry.parameters?.width).map(w => {
    w.updateMatrixWorld(true);
    const { width, height, depth } = w.geometry.parameters, half = new THREE.Vector3(width, height, depth).multiplyScalar(0.5);
    return { at: w.position, reach: half.length(), into: w.matrixWorld.clone().invert(), box: new THREE.Box3(half.clone().negate(), half) };
  });
  const far = Math.max(...[...some.values()].map(q => q.length()));      // how far any of the car is from the place it stands at
  let clear = Infinity, where = '';
  for (const seg of run) for (let d = 0; d < seg.len; d += 0.5) {
    stand(seg, d);
    const near = walls.filter(w => w.at.distanceTo(v.position) < w.reach + far + 0.5);
    if (!near.length) continue;
    for (const q of some.values()) {
      p.copy(q).applyMatrix4(v.matrixWorld);
      for (const w of near) {
        const gap = w.box.distanceToPoint(on.copy(p).applyMatrix4(w.into));
        if (gap < clear) { clear = gap; where = `segment ${run.indexOf(seg)} at ${d} m, car ${q.toArray().map(n => n.toFixed(2))}`; }
      }
    }
  }
  assert.ok(clear >= 0.25 && clear < 0.4, `${clear.toFixed(3)} m from a portal (${where})`);
});

test('no wall of the test scene\'s tunnel stands across a track', () => {
  const { track, group } = tunnelled();
  const walls = group.children.filter(o => o.geometry.parameters?.width);      // the portals' slabs: boxes
  assert.ok(walls.length > 10);
  const p = new THREE.Vector3(), struck = new Set();
  for (const w of walls) w.updateMatrixWorld(true);
  for (const seg of track.segments) for (let d = 0; d <= seg.len; d += 0.5) {
    // A car's height over the rails, and a little to each side of the middle.
    const f = segFrame(seg, Math.min(d, seg.len), 1, {});
    for (const s of [-1.4, 0, 1.4]) {
      for (const w of walls) {
        w.worldToLocal(p.copy(f.pos).addScaledVector(f.side, s).setY(f.pos.y + 2));
        const { width, height, depth } = w.geometry.parameters;
        if (Math.abs(p.x) < width / 2 && Math.abs(p.y) < height / 2 && Math.abs(p.z) < depth / 2) struck.add(`${seg.piece} ${seg.gauge || 'standard'} ${track.segments.indexOf(seg)}`);
      }
    }
  }
  assert.deepEqual([...struck], []);
});
