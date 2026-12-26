// Tests for the atomic drive (src/drive.js, TABLE.atomic): the pile that rises and falls at
// different rates, the rods that follow the same input a second behind, the piston-law pull it
// gives, and what dropStored reports when it is lowered. Pure, in Node. Task 2 of the plan
// (2026-12-26): the figures below are the plan's literals — the roster entry lands with the
// pack in Task 7, so none is read here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MACHINE, STATES, DRIVES, topSpeed, pistonPull, handPull, brakeHolds, stepMachine,
  machineThrottle, restMachine, dropStored, hasDrive, resistance,
} from '../src/drive.js';
import { RANGE } from '../src/roster.js';

// The Radium Queen's figures, as the plan pins them: 7,000 hp normal output (5,219.9 kW), a
// 720,000 lb weight (326.59 t), an estimated 400 kN starting effort and a service speed rigged
// for play at 150 km/h. No tipsAt, no special reverse curve: the piston law both ways.
const queen = { powerKW: 5220, effortKN: 400, topKmh: 150, weightT: 326.5, drive: 'atomic' };
const turbine = { powerKW: 1790, effortKN: 180, topKmh: 145, weightT: 168, drive: 'turbine' };

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

// Step the queen's machine for `secs` from `from` (a machine at rest, as a new train is given
// one), at the given throttle, in slices of `steps` cycled to fill the time.
const machineAfter = (secs, { throttle = 1, derailed = false, steps = [1 / 60], from } = {}) => {
  let m = from === undefined ? restMachine(queen) : from, t = 0, i = 0;
  while (t < secs - 1e-9) { const dt = steps[i++ % steps.length]; m = stepMachine(m, queen, { throttle, derailed, speed: 0 }, dt); t += dt; }
  return m;
};

test('the atomic drive is in the table, with its word and its states', () => {
  assert.equal(hasDrive(queen), true);
  assert.equal(DRIVES.atomic, 'atomic steam');
  assert.deepEqual(STATES, ['revs', 'draught', 'steam', 'pile', 'rods']);
  assert.deepEqual(MACHINE, { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2, steamS: 3, gearS: 0.3, pileS: 12, pileFallS: 20, rodsS: 1 });
  assert.deepEqual(restMachine(queen), { pile: 0, rods: 0, draught: 0.15 });
  const open = stepMachine(null, queen, { throttle: 1, derailed: false }, 0);
  assert.equal(open.pile, 0);                          // a new machine even at full has zero pile
  assert.deepEqual(Object.keys(open).sort(), ['draught', 'pile', 'rods']);
});

test('the pile rises with a 12 s time constant, on any step', () => {
  near(machineAfter(12).pile, 1 - Math.exp(-1), 0.001);        // 0.6321 after 12 s
  near(machineAfter(36).pile, 1 - Math.exp(-3), 0.001);        // 0.9502 after 36 s
  near(machineAfter(60).pile, 1 - Math.exp(-5), 0.001);        // 0.9933 after 60 s
  // The same 36 s in uneven subdivisions, and in one 36 s step, land alike.
  near(machineAfter(36, { steps: [0.03] }).pile, 1 - Math.exp(-3), 0.001);
  near(machineAfter(36, { steps: [36] }).pile, 1 - Math.exp(-3), 0.001);
  near(machineAfter(36, { steps: [0.05, 1 / 60] }).pile, 1 - Math.exp(-3), 0.001);
  // A frame of no time leaves the pile exactly where it was.
  const hot = machineAfter(60);
  const still = stepMachine(hot, queen, { throttle: 1, derailed: false, speed: 0 }, 0);
  assert.equal(still.pile, hot.pile);
  assert.equal(still, hot);
});

test('the pile falls with a 20 s time constant: shut or derailed, to 0 or part way', () => {
  // stepMachine moves the machine it is given, so each expectation starts from a fresh one.
  const from1 = () => ({ ...machineAfter(60), pile: 1 });
  near(machineAfter(20, { throttle: 0, from: from1() }).pile, Math.exp(-1), 0.001);   // 0.3679
  near(machineAfter(20, { derailed: true, from: from1() }).pile, Math.exp(-1), 0.001);
  // From 0.8 aiming at 0.2 (a falling target short of shut): 0.4207 after 20 s.
  const from08 = () => ({ ...machineAfter(60), pile: 0.8 });
  near(machineAfter(20, { throttle: 0.2, from: from08() }).pile, 0.8 - 0.6 * (1 - Math.exp(-1)), 0.001);
  // The same fall in uneven subdivisions, and a frame of no time.
  near(machineAfter(20, { throttle: 0.2, from: from08(), steps: [0.03, 0.02, 1 / 60] }).pile,
    0.8 - 0.6 * (1 - Math.exp(-1)), 0.001);
  const still = stepMachine(from08(), queen, { throttle: 0.2, derailed: false, speed: 0 }, 0);
  assert.equal(still.pile, 0.8);
});

test('the rods follow the same input a second behind, and are not stored', () => {
  near(machineAfter(1).rods, 1 - Math.exp(-1), 0.001);         // 0.6321 at 1 s
  const fromRods1 = { ...machineAfter(60), rods: 1 };
  near(machineAfter(1, { throttle: 0, from: fromRods1 }).rods, Math.exp(-1), 0.001);
  near(machineAfter(1, { throttle: 0.2, from: { ...fromRods1, rods: 0.8 } }).rods, 0.8 - 0.6 * (1 - Math.exp(-1)), 0.001);
  // Not stored: a change of hands or of the reverser leaves the rods where they are, and only
  // the pile is lowered to the incoming regulator.
  const m = { pile: 0.9, rods: 0.3, draught: 0.5 };
  dropStored(m, queen, 0.2);
  assert.equal(m.pile, 0.2);
  assert.equal(m.rods, 0.3);
});

test('stored pile is dropped to the regulator, and each strictly positive loss is reported', () => {
  const calls = [];
  const m = { pile: 0.9, rods: 0.3, draught: 0.5 };
  const got = dropStored(m, queen, 0.2, (state, amount) => calls.push([state, amount]));
  assert.equal(got, m, 'the machine it is given, and that same object back');
  assert.deepEqual(calls, [['pile', 0.7]]);
  assert.equal(m.pile, 0.2);
  // Repeated (nothing above 0.2 left) and upward requests report nothing.
  calls.length = 0;
  dropStored(m, queen, 0.2, (state, amount) => calls.push([state, amount]));
  dropStored(m, queen, 0.5, (state, amount) => calls.push([state, amount]));
  assert.deepEqual(calls, []);
  assert.equal(m.pile, 0.2);
  // A non-finite throttle drops the pile to zero, reporting the whole of it.
  const gone = { pile: 0.5, rods: 0.2, draught: 0.3 };
  dropStored(gone, queen, NaN, (state, amount) => calls.push([state, amount]));
  assert.equal(gone.pile, 0);
  assert.deepEqual(calls, [['pile', 0.5]]);
  // A null machine stays null; a steam machine still returns the same object.
  assert.equal(dropStored(null, queen, 0.2), null);
  const steam = { revs: 0.4, steam: 0.9, draught: 0.7 };
  const steamCalls = [];
  const steamGot = dropStored(steam, turbine, 0.2, (state, amount) => steamCalls.push([state, amount]));
  assert.equal(steamGot, steam);
  assert.equal(steam.steam, 0.2);
  assert.deepEqual(steamCalls, [['steam', 0.7]]);
});

// --- the pull -----------------------------------------------------------------------------------

const FULL = { pile: 1, rods: 1, draught: 1 };

test('full pile from rest, 160 t trailing: the plan\'s independent fixed point', () => {
  near(handPull(queen, { v: 0, throttle: 1, brake: 0, dir: 1, trailT: 160, overdrive: false, machine: FULL }), 0.8222, 0.001);
});

test('at 20 m/s half the pile gives 0.2682 m/s², 160 t trailing, regulator zero or one', () => {
  for (const throttle of [0, 1]) for (const dir of [1, -1]) {
    near(handPull(queen, { v: 20, throttle, brake: 0, dir, trailT: 160, overdrive: false, machine: { ...FULL, pile: 0.5 } }), 0.2682, 0.001);
  }
});

test('the pull is the piston law times the pile, both directions, bare and loaded, overdrive too', () => {
  const speeds = [0, 0.3, 1, 2.5, 5, 10.2, 15, 22, 30, 36, 36.11, 37, 37.5, 40, 61, 75];
  for (const v of speeds) for (const trailT of [0, 160]) for (const od of [false, true]) for (const pile of [0, 0.5, 1]) {
    near(handPull(queen, { v, throttle: 1, brake: 0, dir: 1, trailT, overdrive: od, machine: { ...FULL, pile } }),
      pile * pistonPull(queen, v, trailT, od), 1e-12);
    // The same law behind as ahead: no reverse turbine of its own.
    near(handPull(queen, { v, throttle: 1, brake: 0, dir: -1, trailT, overdrive: od, machine: { ...FULL, pile } }),
      pile * pistonPull(queen, v, trailT, od), 1e-12);
  }
});

test('the regulator shut at a stand means no start, however hot the pile; full brake holds it', () => {
  for (const dir of [1, -1]) for (const pile of [1, 0.9933]) {
    assert.equal(handPull(queen, { v: 0, throttle: 0, brake: 0, dir, trailT: 0, overdrive: false, machine: { ...FULL, pile } }), 0);
    assert.equal(handPull(queen, { v: 0, throttle: 1, brake: 1, dir, trailT: 0, overdrive: false, machine: { ...FULL, pile } }), 0);
  }
  assert.equal(brakeHolds(queen, { v: 0, brake: 1 }), true);
  assert.equal(brakeHolds(queen, { v: 0.01, brake: 1 }), false);
});

test('the piston fade: no fade below top, half at 102%, none at 104% or above', () => {
  // The unfaded law at a speed: min(effort, power / speed) over the whole train's weight.
  const raw = v => Math.min(400, 5220 / Math.max(v, 1)) / 326.5;
  const top = topSpeed(queen, false);                 // 41.67 m/s
  near(handPull(queen, { v: top, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: FULL }), raw(top), 1e-9);
  near(handPull(queen, { v: 1.02 * top, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: FULL }),
    0.5 * raw(1.02 * top), 1e-9);
  // Half the pile halves the pull everywhere, the 102% point included.
  near(handPull(queen, { v: 1.02 * top, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: { ...FULL, pile: 0.5 } }),
    0.25 * raw(1.02 * top), 1e-9);
  for (const v of [1.04 * top, 1.05 * top, 80]) {
    assert.equal(handPull(queen, { v, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: FULL }), 0);
    assert.equal(handPull(queen, { v, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: { ...FULL, pile: 0.5 } }), 0);
  }
});

test('a missing, non-finite or negative pile pulls nothing; one over the top counts as full', () => {
  for (const pile of [undefined, NaN, Infinity, -0.5, -1]) {
    assert.equal(handPull(queen, { v: 20, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: { ...FULL, pile } }), 0, `pile ${pile}`);
  }
  near(handPull(queen, { v: 20, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: { ...FULL, pile: 1.7 } }),
    handPull(queen, { v: 20, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: FULL }), 1e-12);
  assert.equal(handPull(queen, { v: 20, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: null }), 0);
  assert.equal(handPull(queen, { v: 20, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: {} }), 0);
});

test('the machine follows the auto-driver\'s regulator, as every drive does', () => {
  near(machineThrottle(queen, { auto: true, throttle: 0, speed: 20, brake: 0, derailed: false }), 20 / (150 / 3.6), 1e-12);
  assert.equal(machineThrottle(queen, { auto: true, throttle: 0, speed: 20, brake: 0.5, derailed: false }), 0);
  assert.equal(machineThrottle(queen, { auto: false, throttle: 0.4, speed: 20, brake: 0, derailed: false }), 0.4);
  // The pile rises on that regulator too: twelve seconds behind the share that would hold 20 m/s.
  const share = 20 / (150 / 3.6);
  let m = restMachine(queen);
  for (let i = 0; i < 12 * 60; i++) {
    m = stepMachine(m, queen, { throttle: machineThrottle(queen, { auto: true, throttle: 0, speed: 20, brake: 0, derailed: false }), derailed: false, speed: 20 }, 1 / 60);
  }
  near(m.pile, share * (1 - Math.exp(-1)), 0.001);
});

// Every corner of the card, cold to full for 120 s, both directions and overdrive settings:
// the pull stays finite and nonnegative, and is nothing at or above 104% of the applicable
// top, including when a step's momentum carries the speed past it.
const runCorner = (e, { dt = 1 / 60, dir = 1, overdrive = false, secs = 120 } = {}) => {
  let machine = stepMachine(null, e, { throttle: 0, derailed: false }, 0), v = 0;
  const top = topSpeed(e, overdrive);
  for (let i = 1; i <= Math.round(secs / dt); i++) {
    machine = stepMachine(machine, e, { throttle: 1, derailed: false, speed: v }, dt);
    const pull = handPull(e, { v: Math.abs(v), throttle: 1, brake: 0, dir, trailT: 0, overdrive, machine });
    assert.ok(Number.isFinite(pull), `not finite: ${pull} at ${i * dt} s`);
    assert.ok(pull >= 0, `negative: ${pull} at ${i * dt} s`);
    if (Math.abs(v) >= 1.04 * top) assert.equal(pull, 0, `${pull} at ${Math.abs(v)} m/s, over ${1.04 * top}`);
    if (pull !== 0) v += dir * pull * dt;
    v -= Math.sign(v) * Math.min(Math.abs(v), resistance(v, 0) * dt);
    v = Math.max(-15, Math.min(75, v));
  }
  return v;
};

test('every corner of the card pulls finitely, never negatively, and stops pulling at 104% of top', () => {
  for (const powerKW of RANGE.powerKW.slice(0, 2)) for (const effortKN of RANGE.effortKN.slice(0, 2))
    for (const topKmh of RANGE.topKmh.slice(0, 2)) for (const weightT of RANGE.weightT.slice(0, 2))
      for (const od of [false, true]) for (const dir of [1, -1])
        runCorner({ ...queen, powerKW, effortKN, topKmh, weightT }, { dir, overdrive: od });
  // The warp's step of 0.05 s on two of the corners, where the overshoot is biggest.
  runCorner({ ...queen, powerKW: 6000, effortKN: 500, topKmh: 250, weightT: 1 }, { dt: 0.05 });
  runCorner({ ...queen, powerKW: 6000, effortKN: 500, topKmh: 250, weightT: 1 }, { dt: 0.05, overdrive: true });
});

test('a hot first 0.05 s step on a light engine moves it by the whole effort, no other cap', () => {
  // 1 t, 500 kN, 6,000 kW, 20 km/h: 25 m/s a step ordinary, 35 in overdrive (90 and 126 km/h).
  // The integrator is left alone; only the piston fade caps the pull.
  const e = { powerKW: 6000, effortKN: 500, topKmh: 250, weightT: 1, drive: 'atomic' };
  for (const [od, ms] of [[false, 25], [true, 35]]) {
    const pull = handPull(e, { v: 20 / 3.6, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: od, machine: { pile: 1, rods: 1, draught: 1 } });
    near(pull * 0.05, ms, 1e-9);
    near(pull * 0.05 * 3.6, ms * 3.6, 1e-9);
  }
});
