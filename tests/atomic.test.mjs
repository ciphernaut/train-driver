// Tests for the atomic drive (src/drive.js, TABLE.atomic): the pile that rises and falls at
// different rates, the rods that follow the same input a second behind, the piston-law pull it
// gives, and what dropStored reports when it is lowered. Pure, in Node; the integration runs use
// the delivered pack and engineFor('train-loco-atomic'). The law figures below stay the plan's
// independent literals, not read from the roster.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  MACHINE, STATES, DRIVES, topSpeed, pistonPull, handPull, brakeHolds, stepMachine,
  machineThrottle, restMachine, dropStored, hasDrive, resistance, atomicSafety, atomicPileTarget,
  AUTO_PILE_MODE, LIFT_EPS,
} from '../src/drive.js';
import { RANGE, ROSTER } from '../src/roster.js';
import { voiceFor } from '../src/voices.js';

// The Radium Queen's figures, as the plan pins them: 7,000 hp normal output (5,219.9 kW), a
// 720,000 lb weight (326.59 t), an estimated 400 kN starting effort and a service speed rigged
// for play at 150 km/h. No tipsAt, no special reverse curve: the piston law both ways.
const queen = { powerKW: 5220, effortKN: 400, topKmh: 150, weightT: 326.5, drive: 'atomic' };
const turbine = { powerKW: 1790, effortKN: 180, topKmh: 145, weightT: 168, drive: 'turbine' };

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

test('the roster: Radium Queen is a 6-8-6 atomic with her pinned figures, sliders and 3205 beats', () => {
  const entry = ROSTER['train-loco-atomic'];
  assert.ok(entry, 'Radium Queen is in the roster');
  assert.equal(entry.name, 'Radium Queen');
  assert.equal(entry.wheels, '6-8-6');
  assert.equal(entry.kin, 'Invented. Power and weight from the University of Utah X-12 study of 1954, effort and speed chosen for play.');
  assert.equal(entry.drive, 'atomic');
  assert.equal(entry.kinId, undefined);          // no fictitious real class
  assert.equal(entry.voice, undefined);
  assert.equal(entry.tipsAt, undefined);
  assert.deepEqual({ powerKW: entry.powerKW, effortKN: entry.effortKN, topKmh: entry.topKmh, weightT: entry.weightT },
    { powerKW: 5220, effortKN: 400, topKmh: 150, weightT: 326.5 });
  for (const f of Object.keys(RANGE)) {
    const [lo, hi, step] = RANGE[f], x = entry[f];
    assert.ok(x >= lo && x <= hi, `${f} ${x} is inside ${lo}..${hi}`);
    near((x - lo) / step, Math.round((x - lo) / step), 1e-9);
    near(lo + Math.round((x - lo) / step) * step, x, 1e-9);   // the slider round-trips exactly
  }
  assert.deepEqual(entry.facts, { arrangement: '6-8-6', cylinders: 2, layout: 'outside', driverMm: 1800, gaugeMm: 1435, units: 1 });
  const real = JSON.parse(readFileSync(new URL('../voices/gwr-2251-3205.json', import.meta.url), 'utf8'));
  const v = voiceFor({ ...entry, id: 'train-loco-atomic' }, [real]);
  assert.equal(v.from.exhaust.how, 'nearest');
  assert.equal(v.from.exhaust.entry.id, 'gwr-2251-3205');
  near(v.exhaust.bands[0].hz, 168, 1e-9);       // 192 * 1575 / 1800
  assert.deepEqual(v.rhythm, { beatsPerTurn: 4, units: 1 });
});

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
  // A frame of no time does not snap the rods to their target either.
  const frozen = { pile: 0.4, rods: 0.3, draught: 0.5 };
  assert.equal(stepMachine(frozen, queen, { throttle: 1, derailed: false, speed: 0 }, 0), frozen);
  assert.equal(frozen.rods, 0.3);
  // Not stored: a change of hands or of the reverser leaves the rods where they are, and only
  // the pile is lowered to the incoming regulator.
  const m = { pile: 0.9, rods: 0.3, draught: 0.5 };
  dropStored(m, queen, 0.2);
  assert.equal(m.pile, 0.2);
  assert.equal(m.rods, 0.3);
});

test('stepMachine\'s fifth argument feeds only the pile row; rods and draught follow the throttle', () => {
  // Mode 'c': the pile follows speed/top supplied as the fifth argument, while the machine's
  // other states still follow the machineThrottle throttle given as the third argument's throttle.
  const rising = { pile: 0.5, rods: 0.25, draught: 0.5 };
  const got = stepMachine(rising, queen, { throttle: 0.2, derailed: false, speed: 0 }, 1, 0.9);
  assert.equal(got, rising);
  near(got.pile, 0.5319822341482707, 1e-12);     // target 0.9, pileS 12
  near(got.rods, 0.21839397205857214, 1e-12);    // target 0.2, rodsS 1
  near(got.draught, 0.38195919791379, 1e-12);    // target 0.2, draughtS 2
  // A falling pile target from the fifth argument uses the pile's fallSeconds 20; rods and
  // draught still follow the given throttle 0.8.
  const falling = { pile: 0.9, rods: 0.25, draught: 0.5 };
  stepMachine(falling, queen, { throttle: 0.8, derailed: false, speed: 0 }, 1, 0.2);
  near(falling.pile, 0.8658605971504998, 1e-12);
  near(falling.rods, 0.5976663073557067, 1e-12);
  near(falling.draught, 0.61804080208621, 1e-12);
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
  let maxV = 0, maxExcursion = 0;
  for (let i = 1; i <= Math.round(secs / dt); i++) {
    machine = stepMachine(machine, e, { throttle: 1, derailed: false, speed: v }, dt);
    const pull = handPull(e, { v: Math.abs(v), throttle: 1, brake: 0, dir, trailT: 0, overdrive, machine });
    assert.ok(Number.isFinite(pull), `not finite: ${pull} at ${i * dt} s`);
    assert.ok(pull >= 0, `negative: ${pull} at ${i * dt} s`);
    if (Math.abs(v) >= 1.04 * top) assert.equal(pull, 0, `${pull} at ${Math.abs(v)} m/s, over ${1.04 * top}`);
    if (pull !== 0) v += dir * pull * dt;
    v -= Math.sign(v) * Math.min(Math.abs(v), resistance(v, 0) * dt);
    v = Math.max(-15, Math.min(75, v));
    maxV = Math.max(maxV, Math.abs(v));
    maxExcursion = Math.max(maxExcursion, Math.abs(v) - 1.04 * top);
  }
  return { v, maxV, maxExcursion };
};

test('every corner of the card pulls finitely, never negatively, and stops pulling at 104% of top', () => {
  for (const dt of [1 / 60, 0.05]) for (const od of [false, true]) for (const dir of [1, -1]) {
    let stalled = 0, maxV = 0, maxExcursion = 0;
    for (const powerKW of RANGE.powerKW.slice(0, 2)) for (const effortKN of RANGE.effortKN.slice(0, 2))
      for (const topKmh of RANGE.topKmh.slice(0, 2)) for (const weightT of RANGE.weightT.slice(0, 2)) {
        const r = runCorner({ ...queen, powerKW, effortKN, topKmh, weightT }, { dt, dir, overdrive: od });
        if (r.v === 0) stalled++;
        maxV = Math.max(maxV, r.maxV);
        maxExcursion = Math.max(maxExcursion, r.maxExcursion);
      }
    // Four corners (1 kN, 400 t) stay at rest; the other twelve move. The pinned fastest runs
    // and the biggest overshoot past 104% of top are the plan's (0.079/0.158 at 1/60 s,
    // 0.555/1.253 at 0.05 s, within 0.01): an effort floor or a hidden speed clamp moves these.
    assert.equal(stalled, 4, `stalled corners at dt ${dt}, od ${od}, dir ${dir}`);
    if (dir === 1) {
      if (!od) assert.ok(maxV >= 72.20 && maxV <= 72.23, `greatest forward speed ordinary: ${maxV}`);
      else assert.ok(maxV >= 74.99 && maxV <= 75.01, `greatest forward speed overdrive: ${maxV}`);
    } else assert.ok(maxV >= 14.99 && maxV <= 15.01, `greatest reverse magnitude: ${maxV}`);
    const want = dt === 1 / 60 ? (od ? 0.158 : 0.079) : (od ? 1.253 : 0.555);
    near(maxExcursion, want, 0.01);
  }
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

// --- Task 3: the safety valves ------------------------------------------------------------------

// The sample `atomicSafety` decides from: the stepped pile, the target the pile row follows
// (the machineThrottle stepMachine is fed, taken before _drive), whose hand is on the regulator,
// the two brake readings either side of _drive, and whether the engine is off the road.
const sample = (over) => ({ pile: 0.9, target: 0.5, auto: false, brakeIn: 0, brakeOut: 0, derailed: false, ...over });

test('the safety valves lift only while the pile outruns the regulator, by a full 0.3', () => {
  // By hand: the strict excess alone, brake or no brake, wreck or no wreck, no minimum.
  assert.equal(atomicSafety(null, sample({ brakeIn: 0.4, brakeOut: 0.4 }), 0.05).open, true);
  const shutting = atomicSafety({ open: true, remainingS: 0 }, sample({ pile: 0.6, target: 0.3 }), 0.05);
  assert.equal(shutting.open, false);                                    // 0.6 − 0.3 is float-exact 0.3: shut
  assert.equal(shutting.remainingS, 0);
  assert.equal(atomicSafety({ open: true, remainingS: 0 }, sample({ pile: 0.8001 }), 0.05).open, true);
  assert.equal(atomicSafety(null, sample({ derailed: true }), 0.05).open, false);
  // A frame of no time ages nothing: an open lift keeps its minimum.
  assert.deepEqual(atomicSafety({ open: true, remainingS: 0.4 }, sample({ auto: true }), 0), { open: true, remainingS: 0.4 });
});

test('the boundary is target + 0.3 + LIFT_EPS: equality and 1e-12 above shut, 1e-6 above open', () => {
  assert.equal(LIFT_EPS, 1e-9);
  for (const [pile, target] of [[0.3, 0], [0.8, 0.5], [0.9, 0.6], [1, 0.7]]) for (const auto of [false, true]) {
    const at = sample({ pile, target, auto });
    assert.equal(atomicSafety(null, at, 0.05).open, false, `equality ${pile}/${target}, auto ${auto}`);
    assert.equal(atomicSafety(null, { ...at, pile: pile + 1e-12 }, 0.05).open, false, `+1e-12 ${pile}/${target}, auto ${auto}`);
    assert.equal(atomicSafety(null, { ...at, pile: pile + 1e-6 }, 0.05).open, true, `+1e-6 ${pile}/${target}, auto ${auto}`);
  }
});

test('on auto a new lift needs both brake readings zero, then completes its first second', () => {
  const admit = sample({ auto: true });
  assert.equal(AUTO_PILE_MODE, 'b');
  // Either brake reading alone blocks a new opening (the flicker was the transition into braking).
  assert.equal(atomicSafety(null, { ...admit, brakeIn: 0.4 }, 0.05).open, false);
  assert.equal(atomicSafety(null, { ...admit, brakeOut: 0.4 }, 0.05).open, false);
  // Admitted clear of the brake, the lift wins a full second of simulation time, once.
  const first = atomicSafety(null, admit, 0.05);
  assert.equal(first.open, true);
  near(first.remainingS, 0.95, 1e-9);
  const still = atomicSafety(first, admit, 0);
  assert.equal(still.open, true);
  near(still.remainingS, 0.95, 1e-9);                                    // zero dt ages nothing
  // Already open, the minimum is never restarted (the plan's "once").
  assert.equal(atomicSafety({ open: true, remainingS: 0 }, admit, 0.05).remainingS, 0);
  // A brake that arrives inside the first second finishes only that minimum: 19 frames of aging
  // bring the timer to 0 and the minimum still holds the lift through its full second; the
  // twentieth frame after admission closes it at exactly 1.00 s of simulation time.
  const braking = { ...admit, brakeIn: 1, brakeOut: 1 };
  let s = first;
  for (let i = 0; i < 19; i++) s = atomicSafety(s, braking, 0.05);
  assert.equal(s.open, true);                                            // held to the last frame of its second
  near(s.remainingS, 0, 0);
  s = atomicSafety(s, braking, 0.05);
  assert.equal(s.open, false);
  near(s.remainingS, 0, 0);
  // Closed, a fresh genuine opening wins a fresh second.
  const again = atomicSafety(s, admit, 0.05);
  assert.equal(again.open, true);
  near(again.remainingS, 0.95, 1e-9);
  // A wreck closes the valves at once and clears the timer.
  assert.deepEqual(atomicSafety(again, { ...admit, derailed: true }, 0.05), { open: false, remainingS: 0 });
});

test('the three pile modes select the target and the opening rule on the same samples', () => {
  const half = topSpeed(queen, false) / 2;
  // Half top, shown regulator zero, pile 0.9, braking: (a) ordinary machineThrottle target 0,
  // no brake guard or minimum -> open; (b) ordinary target 0, brake guard -> shut; (c) speed/top
  // target 0.5, plain excess against it (0.4 over 0.5) -> open. Three different stated pairs.
  const braking = { auto: true, throttle: 0, speed: half, brake: 0.4, derailed: false };
  const bt = { a: atomicPileTarget(queen, braking, 'a'), b: atomicPileTarget(queen, braking, 'b'),
    c: atomicPileTarget(queen, braking, 'c') };
  assert.deepEqual(bt, { a: 0, b: 0, c: 0.5 });
  const opens = {};
  for (const mode of ['a', 'b', 'c']) {
    const s = sample({ auto: true, pile: 0.9, target: bt[mode], brakeIn: 0.4, brakeOut: 0 });
    opens[mode] = atomicSafety(null, s, 0.05, mode).open;
  }
  assert.deepEqual(opens, { a: true, b: false, c: true });
  // The same at half top with the brake clear: (a) and (b) ordinary target 0.5; (c) target 0.5;
  // all see the 0.4 excess at pile 0.9.
  const clear = { auto: true, throttle: 0, speed: half, brake: 0, derailed: false };
  const ct = { a: atomicPileTarget(queen, clear, 'a'), b: atomicPileTarget(queen, clear, 'b'),
    c: atomicPileTarget(queen, clear, 'c') };
  assert.deepEqual(ct, { a: 0.5, b: 0.5, c: 0.5 });
  const clearOpens = {};
  for (const mode of ['a', 'b', 'c']) {
    const s = sample({ auto: true, pile: 0.9, target: ct[mode], brakeIn: 0, brakeOut: 0 });
    clearOpens[mode] = atomicSafety(null, s, 0.05, mode).open;
  }
  assert.deepEqual(clearOpens, { a: true, b: true, c: true });
  // Mode 'c' opens on auto when the pile really outruns the speed/top target (0.9 against 0.5,
  // brake clear), but stays silent in the traffic-like state where the pile has followed (0.5
  // against 0.5, or the exact 0.3 boundary 0.8 against 0.5).
  assert.equal(atomicSafety(null, sample({ auto: true, pile: 0.9, target: 0.5, brakeIn: 0, brakeOut: 0 }), 0.05, 'c').open, true);
  assert.equal(atomicSafety(null, sample({ auto: true, pile: 0.5, target: 0.5, brakeIn: 0, brakeOut: 0 }), 0.05, 'c').open, false);
  assert.equal(atomicSafety(null, sample({ auto: true, pile: 0.8, target: 0.5, brakeIn: 0, brakeOut: 0 }), 0.05, 'c').open, false);
  // Mode 'a' under auto uses the ordinary target everywhere, never the shown throttle; mode b
  // uses the same target.
  for (const state of [braking, clear,
    { auto: true, throttle: 0.2, speed: half, brake: 0, derailed: false },
    { auto: true, throttle: 0.2, speed: 0, brake: 0.4, derailed: false }]) {
    assert.equal(atomicPileTarget(queen, state, 'a'), machineThrottle(queen, state), JSON.stringify(state));
    assert.equal(atomicPileTarget(queen, state, 'b'), machineThrottle(queen, state), JSON.stringify(state));
    assert.equal(atomicPileTarget(queen, state, 'c'), Math.abs(state.speed) / topSpeed(queen, false), JSON.stringify(state));
  }
  // By hand every mode keeps the manual rule: shown throttle as target, strict excess, no guard
  // or minimum; modes a and c under auto use that same plain opening rule (an early loss shuts
  // at once, with no one-second minimum).
  for (const mode of ['a', 'b', 'c']) {
    assert.equal(atomicPileTarget(queen, { auto: false, throttle: 0.3, speed: half, brake: 0, derailed: false }, mode), 0.3);
    assert.equal(atomicSafety(null, sample({ auto: false, pile: 0.9, target: 0.3, brakeIn: 1, brakeOut: 1 }), 0.05, mode).open, true);
  }
  for (const mode of ['a', 'c']) {
    const lost = atomicSafety({ open: true, remainingS: 1 }, sample({ auto: true, pile: 0.5, target: 0.5 }), 0.05, mode);
    assert.equal(lost.open, false);
    assert.equal(lost.remainingS, 0);
  }
  // Other engines' target is untouched by the modes.
  const tState = { auto: true, throttle: 0, speed: 20, brake: 0, derailed: false };
  for (const mode of ['a', 'c']) assert.equal(atomicPileTarget(turbine, tState, mode), machineThrottle(turbine, tState));
});

test('a real Train under the default follows pure mode b frame by frame through a hot lift and braking', () => {
  const dt = 0.05;
  const t = radium(); primeAuto(t);
  t.s = 2000; t._extend();
  t.speed = topSpeed(t.engine, false) / 2; t.throttle = 0; t.brake = 0;
  t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
  t.machine = { pile: 0.9, rods: 0.2, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  let prev = { open: false, remainingS: 0 }, sawOpen = false, sawBrake = false, sawClosed = false;
  for (let i = 0; i < 26; i++) {
    if (i === 3) { t.s = 1477.85; t._extend(); t.speed = 20; t.throttle = 0; }   // into the curve's brake
    const pre = { auto: t.auto, throttle: t.throttle, speed: t.speed, brake: t.brake, derailed: !!t.derailed };
    const target = atomicPileTarget(t.engine, pre, 'b');
    const m = stepMachine({ ...t.machine }, t.engine, { throttle: target, derailed: !!t.derailed, speed: t.speed }, dt);
    const brakeIn = t.brake;
    t.update(dt);
    const brakeOut = t.brake;
    const expect = atomicSafety(prev, { pile: m.pile, target, auto: pre.auto, brakeIn, brakeOut, derailed: !!t.derailed }, dt, 'b');
    near(t.machine.pile, m.pile, 1e-12);
    assert.equal(t.pileLift, expect.open, `frame ${i} open`);
    near(t._safety.remainingS, expect.remainingS, 1e-12);
    prev = expect;
    if (expect.open) sawOpen = true;
    if (t.brake > 0) sawBrake = true;
    if (sawOpen && !expect.open) sawClosed = true;
  }
  assert.ok(sawOpen, 'the run included an open lift');
  assert.ok(sawBrake, 'the run included braking');
  assert.ok(sawClosed, 'the lift closed after its second');
});

// --- Task 3, through a real Train: the vent and the lift -----------------------------------------

// The delivered pack: its manifest and GLB loaded once through buildPackVehicle, as the game's
// own loadPackVehicle does (turning the model +Z forward to +X forward). The integration runs
// below use the real Queen and her pack length (23 m) over four 22 m, 40 t coaches, the front at
// 'start' plus 60 m, cold under the player's hand with the regulator shut. The exhausts, when
// given, replace the manifest's for that fixture.
import * as THREE from 'three';
import { buildPackVehicle, Train } from '../src/train.js';
import { DEFAULT_LAYOUT, locate } from '../src/layout.js';
import { buildTrack } from '../src/world.js';
import { engineFor } from '../src/roster.js';

const atomicDir = new URL('../packs/train-loco-atomic/', import.meta.url);
const atomicMeta = JSON.parse(readFileSync(new URL('manifest.json', atomicDir), 'utf8'));
const atomicGlb = readFileSync(new URL(atomicMeta.files.model, atomicDir));
const atomicScene = (await new GLTFLoader().parseAsync(
  atomicGlb.buffer.slice(atomicGlb.byteOffset, atomicGlb.byteOffset + atomicGlb.byteLength), '')).scene;
const atomicModel = () => { const m = atomicScene.clone(true); m.rotation.y = Math.PI / 2; return m; };
const coachLengthM = JSON.parse(readFileSync(new URL('../packs/train-coach-teak/manifest.json', import.meta.url), 'utf8')).train.lengthM;

const queenModel = () => {
  const m = new THREE.Group();
  for (const n of ['body', 'wheel']) { const o = new THREE.Object3D(); o.name = n; o.position.y = 1; m.add(o); }
  return m;
};
const radium = ({ exhausts, coaches = 4, main = false, od = false } = {}) => {
  const coach = () => {
    const c = buildPackVehicle({ id: 'test-coach', kind: 'train', train: { lengthM: coachLengthM } }, queenModel());
    c.userData.weightT = 40;
    return c;
  };
  const track = buildTrack(DEFAULT_LAYOUT);
  if (main) track.switches.find(s => s.id === 'fastIn').mode = 'straight';   // held for the main line
  const meta = exhausts ? { ...atomicMeta, train: { ...atomicMeta.train, exhausts } } : atomicMeta;
  const t = new Train(track, [buildPackVehicle(meta, atomicModel()), ...Array.from({ length: coaches }, coach)], []);
  t.engine = engineFor('train-loco-atomic');
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = 0; t.brake = 0; t.pressure = 0.5;
  t.overdrive = od; t.accidents = true;
  t.update(0);
  assert.equal(t.engine.name, 'Radium Queen');
  assert.equal(t.engine.drive, 'atomic');
  assert.equal(t.lead.userData.meta.id, 'train-loco-atomic');
  assert.equal(t.trailT, 160 * (coaches / 4));
  assert.equal(t.length, 113.4 - (4 - coaches) * (coachLengthM + 0.6));
  assert.ok(t.speed === 0, `initial speed ${t.speed}`);
  assert.equal(t.safetyOpen, false, 'shut, cold and standing: nothing is open');
  return t;
};

// The delivered pack compared with the roster, the brief and its own manifest: loaded through
// buildPackVehicle exactly as the game does, with nothing left out by the tolerant loader.
test("the real pack: manifest and GLB match Radium Queen's roster, brief, rods, outlets and port glows", () => {
  assert.equal(atomicMeta.schemaVersion, '1.4.0');
  assert.equal(atomicMeta.id, 'train-loco-atomic');
  assert.equal(atomicMeta.kind, 'train');
  assert.equal(atomicMeta.displayName, 'Radium Queen');
  assert.equal(atomicMeta.train.role, 'locomotive');
  assert.equal(atomicMeta.train.service, 'passenger');
  assert.equal(atomicMeta.train.lengthM, 23);
  assert.equal(atomicMeta.train.widthM, 3.042);
  assert.equal(atomicMeta.train.heightM, 4.533);
  assert.equal(atomicMeta.provenance?.generator, 'generators/train-loco-atomic.mjs');
  assert.ok(atomicGlb.length < 10_000_000, `GLB is ${atomicGlb.length} bytes (brief: under 10 MB)`);
  // Raw geometry budget from the brief: about 68,000 triangles (62-74k preferred), at most 8 materials.
  let tris = 0;
  const rawMats = new Set();
  atomicScene.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    for (const m of [].concat(o.material)) rawMats.add(m.name);
  });
  assert.equal(tris, 67396);
  assert.equal(rawMats.size, 5);
  assert.ok(rawMats.has('Glass') && rawMats.has('Lamp glass') && rawMats.has('Iron') && rawMats.has('Bright metal') && rawMats.has('Paint and masonry'));
  assert.ok(rawMats.size <= 8);

  const warns = [];
  const wasWarn = console.warn;
  let v;
  try {
    console.warn = (...a) => warns.push(a.join(' '));
    v = buildPackVehicle(atomicMeta, atomicModel());
  } finally { console.warn = wasWarn; }
  assert.deepEqual(warns, [], 'every moving part, rod, truck, outlet and glow loaded without a warning');
  const u = v.userData;
  assert.equal(u.length, 23);
  assert.equal(u.meta.id, 'train-loco-atomic');
  // No fallback: the manifest id is in the roster, with Radium Queen's name and atomic drive.
  const engine = engineFor(atomicMeta.id);
  assert.equal(engine.name, 'Radium Queen');
  assert.equal(engine.drive, 'atomic');
  assert.equal(engine.powerKW, 5220);
  assert.equal(engine.effortKN, 400);
  assert.equal(engine.topKmh, 150);
  assert.equal(engine.weightT, 326.5);

  // Ten wheelsets in descending Z, the six truck axles at 0.46 m and four drivers at 0.9 m.
  const zs = [9.6, 8, 6.4, 3, 1, -1, -3, -6.4, -8, -9.6];
  assert.equal(u.wheels.length, 10);
  u.wheels.forEach((w, i) => {
    assert.equal(w.name, `wheelset_${i + 1}`);
    const r = Math.abs(zs[i]) > 3 ? 0.46 : 0.9;
    assert.equal(w.radius, r, `${w.name} radius`);
    assert.equal(w.node.parent, u.model, `${w.name} is a direct root child`);
    near(w.node.position.x, 0, 1e-12);
    near(w.node.position.y, r, 1e-12);
    near(w.node.position.z, zs[i], 1e-12);
    near(w.node.rotation.x, 0, 1e-12);
  });
  // Four rods, all on the one 0.9 m driver wheelset_5, each with a crosshead where it is a
  // connecting rod. The render page's two radius sources agree exactly: facts.driverMm / 2000.
  assert.equal(u.rods.length, 4);
  assert.deepEqual(u.rods.map(r => r.node.name), ['rod_coupling_R', 'rod_main_R', 'rod_coupling_L', 'rod_main_L']);
  const wheelset5 = u.wheels.find(w => w.name === 'wheelset_5');
  assert.equal(wheelset5.radius, 0.9);
  assert.equal(atomicMeta.train.rods[0].wheelset, 'wheelset_5');
  assert.equal(engine.facts.driverMm / 2000, wheelset5.radius);
  assert.equal(engine.facts.driverMm / 2000, u.rods[0].wheel.radius);
  assert.equal(u.rods[0].wheel.radius, 0.9);
  for (const r of u.rods) {
    assert.equal(r.wheel, wheelset5);
    assert.equal(r.node.parent, u.model);
    if (r.type === 'connecting') assert.ok(r.crosshead && r.crosshead.parent === u.model, `${r.node.name} crosshead`);
  }
  assert.deepEqual(u.rods.filter(r => r.crosshead).map(r => r.crosshead.name).sort(), ['crosshead_L', 'crosshead_R']);

  // Two machine parts: control_rods slides 0.6 m by rods; governor spins 120 a minute by pile.
  assert.equal(u.moving.length, 2);
  const [rods, governor] = u.moving;
  assert.deepEqual({ node: rods.node.name, kind: rods.kind, axis: rods.axis, by: rods.by, travelM: rods.travelM },
    { node: 'control_rods', kind: 'slide', axis: 'y', by: 'rods', travelM: 0.6 });
  assert.deepEqual({ node: governor.node.name, kind: governor.kind, axis: governor.axis, by: governor.by, perMin: governor.perMin },
    { node: 'governor', kind: 'spin', axis: 'y', by: 'pile', perMin: 120 });
  for (const p of u.moving) assert.equal(p.node.parent, u.model);

  // Two trucks, each with its frame and three wheelsets, on the outer axles of each triple.
  assert.equal(u.trucks.length, 2);
  assert.deepEqual(u.trucks.map(t => [t.name, t.zf, t.zr, t.nodes.map(n => n.node.name)]), [
    ['prow', 9.6, 6.4, ['truck_front', 'wheelset_1', 'wheelset_2', 'wheelset_3']],
    ['cab', -6.4, -9.6, ['truck_rear', 'wheelset_8', 'wheelset_9', 'wheelset_10']],
  ]);

  // Only two exhaust outlets: safety and wisp at the brief's coordinates; no chimney or others.
  assert.deepEqual(u.exhausts.map(e => e.type), ['safety', 'wisp']);
  assert.deepEqual(u.exhausts.map(e => e.at.toArray()), [[0, 4.18, -1.58], [1.31, 3.38, 5.1]]);
  assert.deepEqual(atomicMeta.train.exhausts.map(e => e.type), ['safety', 'wisp']);

  // Nine glows: each numbered port on both sides is its own root child and its own material,
  // teal #14b84c with a 0.9 m halo; the fins are one glow #902411 above 0.6 with no halo.
  assert.equal(u.glows.length, 9);
  const ports = u.glows.filter(g => /^port_\d+$/.test(g.node)).sort((a, b) => Number(a.node.slice(5)) - Number(b.node.slice(5)));
  assert.deepEqual(ports.map(g => g.node), ['port_1', 'port_2', 'port_3', 'port_4', 'port_5', 'port_6', 'port_7', 'port_8']);
  const portMats = [];
  const sides = { neg: [], pos: [] };
  for (const g of ports) {
    assert.equal(g.by, 'pile');
    assert.equal(g.colour, '#14b84c');
    assert.equal(g.halo, 0.9);
    assert.equal(g.above, undefined);
    assert.equal(g.meshes.length, 1, `${g.node} has one mesh of its own`);
    const mesh = g.meshes[0];
    assert.equal(mesh.parent, u.model, `${g.node} is a direct root child`);
    assert.equal(mesh.name, g.node);
    assert.equal(mesh.material.name, '', 'the glow clone keeps no material name for Sky');
    assert.equal(mesh.material.emissive.getHex(), 0x14b84c);
    assert.equal(mesh.material.emissiveIntensity, 0);
    portMats.push(mesh.material);
    if (mesh.position.x < 0) sides.neg.push(mesh); else sides.pos.push(mesh);
    near(mesh.position.y, 2.555, 1e-6);
  }
  assert.equal(sides.neg.length, 4);
  assert.equal(sides.pos.length, 4);
  assert.equal(new Set(portMats).size, 8, 'each port has its own cloned material, not one batched glow');
  for (let i = 0; i < 4; i++) {
    near(sides.neg[i].position.x, -sides.pos[i].position.x, 1e-6);
    near(sides.neg[i].position.y, sides.pos[i].position.y, 1e-6);
    near(sides.neg[i].position.z, sides.pos[i].position.z, 1e-6);
  }
  assert.deepEqual(sides.neg.map(m => +m.position.z.toFixed(3)), [-1.77, -0.59, 0.59, 1.77]);
  const fins = u.glows.find(g => g.node === 'fins');
  assert.ok(fins);
  assert.equal(fins.by, 'pile');
  assert.equal(fins.colour, '#902411');
  assert.equal(fins.above, 0.6);
  assert.equal('halo' in fins, false);
  assert.equal(fins.meshes.length, 1);
  assert.equal(fins.meshes[0].material.emissive.getHex(), 0x902411);
  assert.equal(fins.meshes[0].material.emissiveIntensity, 0);
  assert.notEqual(fins.meshes[0].material, portMats[0]);
  // The brief's overall bounds: 23 m long, at most 3.1 m wide and 4.6 m high.
  const box = new THREE.Box3().setFromObject(v);
  const size = box.getSize(new THREE.Vector3());
  near(size.x, 23, 1e-3);
  near(size.z, 3.042, 1e-3);
  near(box.max.y, 4.533, 1e-3);
  assert.ok(size.z <= 3.1);
  assert.ok(box.max.y <= 4.6);
  assert.ok(box.min.y >= -0.0251, 'nothing below the flange line');
});

test('the real assembly: the 60 s loaded window, control rods at 0.379 m after 1 s, lit ports and hot fins', () => {
  const t = radium();
  assert.equal(t.length, 113.4);
  const rodsPart = t.lead.userData.moving.find(p => p.node.name === 'control_rods');
  const govPart = t.lead.userData.moving.find(p => p.node.name === 'governor');
  assert.ok(rodsPart && govPart);
  for (const g of t.lead.userData.glows) assert.equal(g.meshes[0].material.emissiveIntensity, 0, 'cold at rest');
  t.throttle = 1; t.brake = 0;
  for (let i = 0; i < 20; i++) t.update(0.05);        // 1 s from rest at full demand
  near(t.machine.rods, 1 - Math.exp(-1), 1e-9);
  near(rodsPart.at, 0.379, 0.002);
  near(rodsPart.node.position.y - rodsPart.rest.y, rodsPart.at, 1e-12);
  for (let i = 20; i < 1200; i++) t.update(0.05);     // to 60 s loaded
  const kmh = t.speed * 3.6;
  assert.ok(kmh >= 101.8 && kmh <= 102.6, `speed at 60 s: ${kmh}`);
  assert.ok(t.s >= 905 && t.s <= 916, `s at 60 s: ${t.s}`);
  assert.ok(t.machine.pile >= 0.992 && t.machine.pile <= 0.995, `pile at 60 s: ${t.machine.pile}`);
  assert.ok(!t.derailed);
  assert.ok(govPart.at > 0, 'the governor has spun');
  assert.ok(rodsPart.at > 0.599 && rodsPart.at < 0.601, `control rods raised at 60 s: ${rodsPart.at}`);
  // The ports burn with the pile; the fins wait for 0.6 and glow red above it.
  const pile = t.machine.pile;
  for (const g of t.lead.userData.glows.filter(g => /^port_\d+$/.test(g.node))) {
    near(g.level, pile, 1e-12);
    near(g.meshes[0].material.emissiveIntensity, pile, 1e-12);
    assert.ok(g.meshes[0].material.emissiveIntensity > 0.9);
  }
  const fins = t.lead.userData.glows.find(g => g.node === 'fins');
  const wantFins = Math.max(0, Math.min(1, (pile - 0.6) / 0.4));
  near(fins.level, wantFins, 1e-12);
  near(fins.meshes[0].material.emissiveIntensity, wantFins, 1e-12);
  assert.ok(fins.level > 0.9, `fins hot at 60 s: ${fins.level}`);
});

// The plan's driving runs (lines 55-65): the real Queen from the default start, manual, no brake,
// full regulator, accidents on, at both the game's 0.05 s step and 1/60 s. `runQueen` records the
// first crossing of each speed, samples at whole seconds, the way through `fastIn`, the first
// wreck and (shutting at 60 s) the pile-lift time, the boiler's next lift and the stop under brake.
const runQueen = (dt, { coaches = 4, main = false, od = false, cut = Infinity, brakeAt = Infinity, seconds = 400 } = {}) => {
  const t = radium({ coaches, main, od });
  const track = t.track;
  const out = { hit: {}, samples: {}, liftS: 0, leg: null, wreck: null, blowAt: null, stopAt: null, stopS: null };
  let time = 0, stopTime = null;
  for (let i = 1; i <= Math.round(seconds / dt) + 1e-9; i++) {
    time = +(i * dt).toFixed(6);
    t.throttle = time <= cut ? 1 : 0;
    if (time > brakeAt) t.brake = 1;
    t.update(dt);
    if (t.pileLift) out.liftS += dt;
    if (t.s > 1870 && !out.leg) out.leg = track.switches.find(s => s.id === 'fastIn').state;
    const v = t.speed * 3.6;
    for (const k of [20, 60, 100, 140, 150]) if (v >= k && !out.hit[k]) out.hit[k] = time;
    for (const k of [30, 60, 120, 400, 65, 70, 80, 84, 100]) {
      if (Math.abs(time - k) < dt / 2) out.samples[k] = {
        v, s: t.s, pile: t.machine.pile, pressure: t.pressure, lift: t.pileLift, blowing: t.blowing,
      };
    }
    if (t.derailed && !out.wreck) {
      const seg = t.path[t._at(t.s)].seg;
      out.wreck = { time, s: t.s, piece: seg.piece, out: t.derailed.out, recovered: t.derailed.lift };
    }
    if (cut === 60 && time > 60 && t.blowing && out.blowAt === null) out.blowAt = time - 60;
    if (brakeAt < Infinity && time > brakeAt + 0.1 && t.speed === 0 && stopTime === null) {
      stopTime = time; out.stopAt = time - brakeAt; out.stopS = t.s;
    }
    if (out.wreck) break;
    if (stopTime !== null && time > stopTime + 2) break;
  }
  out.t = t;
  return out;
};

test('the windows: first crossings and speeds at 30, 60 and 120 s, at 0.05 s and 1/60 s', () => {
  for (const dt of [0.05, 1 / 60]) {
    const r = runQueen(dt, { seconds: 130 });
    for (const [k, [lo, hi]] of [[20, [15.5, 16]], [60, [32.4, 33]], [100, [57.9, 58.6]], [140, [100.3, 101.1]], [150, [115, 115.9]]]) {
      between(r.hit[k], lo, hi, `${k} km/h at dt ${dt}`);
    }
    for (const [k, [lo, hi]] of [[30, [53.8, 54.6]], [60, [101.8, 102.6]], [120, [151.8, 152.4]]]) {
      between(r.samples[k].v, lo, hi, `speed at ${k} s, dt ${dt}`);
    }
    const at60 = r.samples[60];
    between(at60.s, 905, 916, `s at 60 s, dt ${dt}`);
    between(at60.pile, 0.992, 0.995, `pile at 60 s, dt ${dt}`);
    assert.equal(r.leg, 'branch', 'flat out takes the fast line');
    assert.equal(r.wreck, null);
    assert.ok(!r.t.derailed, 'on the rails');
  }
});

test('the windows: 400 s on the fast line and held main, neither derails', () => {
  for (const dt of [0.05, 1 / 60]) {
    const fast = runQueen(dt, { seconds: 400 });
    between(fast.samples[400].v, 153.8, 154.1, `fast 400 s speed at dt ${dt}`);
    between(fast.samples[400].s, 15040, 15070, `fast 400 s position at dt ${dt}`);
    assert.equal(fast.leg, 'branch', 'fast line taken at the first passage');
    assert.equal(fast.wreck, null);
    assert.ok(!fast.t.derailed, 'fast line did not derail');
    const held = runQueen(dt, { main: true, seconds: 400 });
    between(held.samples[400].v, 153.8, 154.1, `held main 400 s speed at dt ${dt}`);
    between(held.samples[400].s, 15040, 15070, `held main 400 s position at dt ${dt}`);
    assert.equal(held.leg, 'straight', 'held main taken at the first passage');
    assert.equal(held.wreck, null);
    assert.ok(!held.t.derailed, 'held main did not derail');
  }
});

test('the windows: overdrive comes off first on R160 fast and R144 held main, at the measured point', () => {
  for (const dt of [0.05, 1 / 60]) {
    for (const [main, piece] of [[false, 'R160R'], [true, 'R144R']]) {
      const r = runQueen(dt, { od: true, main, seconds: 120 });
      assert.ok(r.wreck, `derailed at dt ${dt}${main ? ' on main' : ' on fast'}`);
      between(r.wreck.time, 89.4, 90.1, `wreck time, dt ${dt}, main ${main}`);
      between(r.wreck.s, 2814, 2822, `wreck s, dt ${dt}, main ${main}`);
      assert.equal(r.leg, main ? 'straight' : 'branch');
      assert.equal(r.wreck.piece, piece, `the curve it came off on (dt ${dt}, main ${main})`);
      assert.equal(r.wreck.recovered, false, 'still lying where it came off');
    }
  }
});

test('the windows: light and fast, 100 in 42-42.6 s, settles at 154.4-154.9 on the rails', () => {
  for (const dt of [0.05, 1 / 60]) {
    const r = runQueen(dt, { coaches: 0, seconds: 400 });
    between(r.hit[100], 42, 42.6, `100 km/h light, dt ${dt}`);
    between(r.samples[400].v, 154.4, 154.9, `light 400 s speed, dt ${dt}`);
    assert.equal(r.t.trailT, 0);
    assert.equal(r.t.length, 23);
    assert.equal(r.wreck, null);
    assert.ok(!r.t.derailed, 'light engine on the rails');
  }
});

test('the windows: shut at 60 s without brake, the pile still pulls, the boiler lifts again after 38 s', () => {
  for (const dt of [0.05, 1 / 60]) {
    const r = runQueen(dt, { cut: 60, seconds: 101 });
    const want = {
      65: [0.774, 107.18], 70: [0.602, 110.67], 80: [0.365, 114.66],
      84: [0.299, 115.50], 100: [0.134, 116.35],
    };
    for (const [k, [pile, kmh]] of Object.entries(want)) {
      const s = r.samples[k];
      near(s.pile, pile, 0.003);
      near(s.v, kmh, 0.4);
    }
    assert.ok(r.samples[100].v > r.samples[84].v, 'still pulling after the shutoff');
    assert.equal(r.samples[84].lift, false, 'pile lift off at +24 s');
    between(r.liftS, 23.8, 24.05, `pile lift duration at dt ${dt}`);
    between(r.blowAt, 38.2, 38.4, `the boiler lifts again at dt ${dt}`);
    assert.equal(r.samples[84].blowing, false, 'boiler not yet lifting at +24 s');
    assert.equal(r.samples[100].blowing, true, 'boiler open at +40 s');
    assert.equal(r.samples[100].lift, false, 'the second lift is the boiler alone');
    assert.equal(r.wreck, null);
  }
});

test('the windows: shut and brake fully at 60 s stops in 33.4-34.1 s at s 1398-1410, then stays put', () => {
  for (const dt of [0.05, 1 / 60]) {
    const r = runQueen(dt, { cut: 60, brakeAt: 60, seconds: 101 });
    between(r.stopAt, 33.4, 34.1, `stop time after braking at dt ${dt}`);
    between(r.stopS, 1398, 1410, `stop position at dt ${dt}`);
    const t = r.t, s = t.s;
    for (let i = 0; i < 40; i++) t.update(dt);
    assert.equal(t.speed, 0, `holds at rest at dt ${dt}`);
    assert.equal(t.s, s, `does not creep at dt ${dt}`);
  }
});

test('the hot extreme in the real Train: the first 0.05 s step moves it by 90 / 126 km/h', () => {
  for (const [od, kmh] of [[false, 89.99], [true, 125.99]]) {
    const t = radium({ coaches: 0 });
    t.engine = { powerKW: 6000, effortKN: 500, topKmh: 20, weightT: 1, drive: 'atomic' };
    t.machine = { pile: 1, rods: 1, draught: 1 };     // hot: the integrator is left alone
    t.speed = 0; t.throttle = 1; t.brake = 0; t.overdrive = od;
    t.update(0.05);
    near(t.speed * 3.6, kmh, 0.1);
  }
});

test('the first full-regulator step from a hot primed machine uses the stepped pile, not the previous one', () => {
  const t = radium();
  t.pressure = 0; t.throttle = 1; t.brake = 0; t.speed = 0;
  t.machine = { pile: 0.5, rods: 0.5, draught: 0.15 };
  t.update(0.05);
  const stepped = 0.5 + (1 - 0.5) * (1 - Math.exp(-0.05 / 12));
  near(t.machine.pile, stepped, 1e-12);
  near(t.speed, 0.020040451319678104, 1e-12);        // stepped pile 0.502079 gives this speed
  const previousPileSpeed = 0.019954984583761565;   // what stepping the machine after traction gives
  assert.ok(t.speed - previousPileSpeed > 5e-5, `machine step must precede traction (${t.speed})`);
});

test('an automatic pile lift leaves the boiler pressure history exactly as without it', () => {
  const run = pile => {
    const t = radium();
    primeAuto(t);
    // Hold speed and the shown controls steady under the auto-driver so both runs have the same
    // pressure inputs (speed, throttle, heat) frame for frame, while the auto pile target is
    // machineThrottle (speed/top = 15 / 41.667 = 0.36).
    t._drive = function () { this.throttle = 0; this.brake = 0; this.speed = 15; };
    t.pressure = 0.4; t.blowing = false; t.heat = 0.8;
    t.machine = { pile, rods: 0.5, draught: 0.15 };
    t._safety = { open: false, remainingS: 0 };
    t.ventS = 0;
    const pressures = [];
    let liftFrames = 0;
    for (let i = 0; i < 100; i++) {
      t.update(0.05);
      if (t.pileLift) liftFrames++;
      pressures.push(t.pressure);
    }
    return { t, pressures, liftFrames };
  };
  const lifted = run(0.9);
  const quiet = run(0.2);
  assert.equal(lifted.t.auto, true, 'the lifted run is auto-driven');
  assert.ok(lifted.liftFrames > 0, `the hot run really lifted the valves on auto (${lifted.liftFrames} frames)`);
  assert.equal(lifted.liftFrames, 100, 'the lift stays open for the 5 s while the pile outruns the target');
  assert.equal(quiet.liftFrames, 0, 'the cool run has no pile lift');
  assert.deepEqual(lifted.pressures, quiet.pressures, 'pressure history is independent of an automatic pile lift');
  assert.notEqual(lifted.pressures.at(-1), lifted.pressures[0], 'the pressure really changed');
});

// A smoke pool that records each emission as a plain copy (as tests/train-parts.test.mjs does).
const smokeRecorder = () => {
  const rec = [];
  return { rec, pool: { emit: (p, v, s0, s1, life, alpha, shade) =>
    rec.push({ p: { x: p.x, y: p.y, z: p.z }, v: { ...v }, s0, s1, life, alpha, shade }) } };
};
const jet = r => r.v.y >= 9 && r.v.y <= 13;       // the safety valves' high, straight-up jet
const wisp = r => Math.abs(r.v.y - 1.4) < 1e-9;   // the wisp's lazy rise

test('the pile lift is a strict 0.3 excess even at dt zero, with pressure low', () => {
  for (const [pile, open] of [[0.3, false], [0.3001, true]]) {
    const t = radium();
    t.pressure = 0; t.blowing = false; t.heat = 0;
    t.throttle = 0; t.brake = 0; t.speed = 0;
    t.machine = { pile, rods: pile, draught: 0.15 };
    t._safety = { open: false, remainingS: 1e-9 };   // no minimum may carry it over
    t.update(0);
    assert.equal(t.blowing, false, 'pressure low: boiler is not lifting them');
    assert.equal(t.pileLift, open, `pile ${pile} at dt zero`);
    assert.equal(t.safetyOpen, open, `dome open at pile ${pile}, dt zero`);
  }
});

test('the safety outlet jets 15-17 times a second of pile lift, none once shut; the wisp goes on', () => {
  const safetyAt = [0, 4, 3], wispAt = [0, 2, -1];
  const t = radium({ coaches: 0, exhausts: [
    { type: 'safety', positionM: safetyAt }, { type: 'wisp', positionM: wispAt },
  ] });
  const { rec, pool } = smokeRecorder();
  t.smoke = pool;
  t.pressure = 0; t.blowing = false; t.heat = 0;
  t.throttle = 0; t.brake = 0; t.speed = 0;
  t.machine = { pile: 1, rods: 0, draught: 0.15 };
  for (let i = 0; i < 20; i++) t.update(0.05);        // 1 s of pile lift
  const jets = rec.filter(jet);
  between(jets.length, 15, 17, `safety jets in a second of lift (${jets.length})`);
  assert.ok(rec.filter(wisp).length >= 2, 'the wisp kept emitting');
  const p0 = t.lead.userData.model.localToWorld(new THREE.Vector3(...safetyAt));
  const w0 = t.lead.userData.model.localToWorld(new THREE.Vector3(...wispAt));
  assert.ok(Math.abs(p0.y - w0.y) > 1, 'the two outlets are at distinct heights');
  for (const r of jets) {
    near(r.p.x, p0.x, 1e-6); near(r.p.y, p0.y, 1e-6); near(r.p.z, p0.z, 1e-6);
    assert.ok(r.v.x >= -0.45 && r.v.x <= 0.45 && r.v.z >= -0.45 && r.v.z <= 0.45, 'jet vertical, jitter ±0.45');
  }
  for (const r of rec.filter(wisp)) {
    near(r.p.x, w0.x, 1e-6); near(r.p.y, w0.y, 1e-6); near(r.p.z, w0.z, 1e-6);
  }
  // Shut the lift: the pile falls under the excess; no more safety jets, the wisp goes on.
  rec.length = 0;
  t.machine.pile = 0.2;
  for (let i = 0; i < 20; i++) t.update(0.05);
  assert.equal(t.pileLift, false, 'lift shut');
  assert.equal(rec.filter(jet).length, 0, 'no safety jets once shut');
  assert.ok(rec.filter(wisp).length >= 2, 'the wisp still emits once the lift is shut');
});

test('the 60 s shutoff behaves the same with and without a smoke pool, boiler and pile independent', () => {
  for (const attached of [false, true]) {
    for (const dt of [0.05, 1 / 60]) {
      const t = radium({ exhausts: attached ? [
        { type: 'safety', positionM: [0, 4, 3] }, { type: 'wisp', positionM: [0, 2, -1] },
      ] : undefined });
      const { rec, pool } = smokeRecorder();
      if (attached) t.smoke = pool;
      let liftS = 0, blowAt = null, safetyJets = 0;
      for (let i = 1; i <= Math.round(101 / dt) + 1e-9; i++) {
        const time = +(i * dt).toFixed(6);
        t.throttle = time <= 60 ? 1 : 0;
        t.update(dt);
        if (t.pileLift) liftS += dt;
        if (time > 60 && t.blowing && blowAt === null) blowAt = time - 60;
        if (attached) safetyJets += rec.splice(0).filter(jet).length;
      }
      between(liftS, 23.8, 24.05, `lift time, attached ${attached}, dt ${dt}`);
      assert.equal(t.pileLift, false, 'pile lift off at +41 s');
      between(blowAt, 38.2, 38.4, `boiler lift at +38 s, attached ${attached}, dt ${dt}`);
      assert.equal(t.blowing, true, 'the boiler is still blowing at +41 s');
      assert.equal(t.safetyOpen, true, 'dome open from the boiler alone');
      if (attached) assert.ok(safetyJets > 0, 'the smoke pool did fire the safety outlet');
    }
  }
  // Ordinary pressure alone opens the dome with a cold pile and pressure 1.
  const t = radium({ exhausts: [{ type: 'safety', positionM: [0, 4, 3] }] });
  const { rec, pool } = smokeRecorder();
  t.smoke = pool;
  t.machine.pile = 0; t.pileLift = false; t.ventS = 0; t.heat = 0;
  t.pressure = 1; t.blowing = false; t.throttle = 0; t.speed = 0;
  t.update(0.05);
  assert.equal(t.pileLift, false, 'cold pile is not lifting anything');
  assert.equal(t.blowing, true, 'the boiler itself is blowing off');
  assert.equal(t.safetyOpen, true, 'the dome is open to the boiler');
  for (let i = 0; i < 19; i++) t.update(0.05);
  between(rec.filter(jet).length, 15, 17, 'boiler-only safety jets');
});

// Prime the auto-driver before setting the pile (the first update's change of hands drops nothing
// when the machine is still cold), then put the train in the state the test needs.
const primeAuto = t => { t.auto = true; t.throttle = 0; t.brake = 0; t.update(0); };

test('on auto the pile lifts at 0.9 only clear of the brake either side of _drive; 0.6 never does', () => {
  const half = () => {
    const t = radium(); primeAuto(t);
    t.s = 2000; t._extend();                       // a clear straight: the auto-driver wants 22 m/s
    t.speed = topSpeed(t.engine, false) / 2; t.throttle = 0; t.brake = 0;
    t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
    t._safety = { open: false, remainingS: 0 };
    return t;
  };
  // At half top, shown throttle zero and pile 0.6: the excess over 0.5 is only 0.1.
  const coldEnough = half(); coldEnough.machine = { pile: 0.6, rods: 0, draught: 0.15 };
  coldEnough.update(0.05);
  assert.equal(coldEnough.brake, 0, 'the auto-driver is not braking on the clear straight');
  assert.equal(coldEnough.pileLift, false, 'pile 0.6 does not lift');
  assert.equal(coldEnough.safetyOpen, false);
  // At 0.9 with both brake readings zero it opens.
  const hot = half(); hot.machine = { pile: 0.9, rods: 0, draught: 0.15 };
  hot.update(0.05);
  assert.equal(hot.brake, 0, 'both brake readings zero');
  assert.equal(hot.pileLift, true, 'pile 0.9 lifts on the clear straight');
  assert.equal(hot.safetyOpen, true);
  // Incoming brake positive: blocked even if _drive would release it.
  const inBrake = half(); inBrake.machine = { pile: 0.9, rods: 0, draught: 0.15 }; inBrake.brake = 1;
  inBrake.update(0.05);
  assert.equal(inBrake.brake, 0, 'the straight releases the brake during _drive');
  assert.equal(inBrake.pileLift, false, 'incoming brake blocks a new lift');
  // Outgoing brake positive: the transition into braking blocks even with incoming brake zero.
  const outBrake = half();
  outBrake.s = 1477.85; outBrake._extend();        // a falling curve limit, below half top
  outBrake.machine = { pile: 0.9, rods: 0, draught: 0.15 };
  outBrake.update(0.05);
  assert.ok(outBrake.brake > 0.3, `the auto-driver brakes: ${outBrake.brake}`);
  assert.equal(outBrake.pileLift, false, 'outgoing brake blocks a new lift');
  assert.equal(outBrake.safetyOpen, false);
});

test('the pre-braking trace of the light run opens nothing, stays shut in braking, and renews on release', () => {
  // The one-step trace of the plan's line 134: at 128.4 s the shown throttle is 0.234 and the pile
  // 0.829 (an excess of 0.47 over the 0.358 target), the incoming brake is still 0, and _drive
  // puts the brake at about 0.4. With policy (b) no jet or roar request appears even for one frame.
  const t = radium({ exhausts: [{ type: 'safety', positionM: [0, 4, 3] }, { type: 'wisp', positionM: [0, 2, -1] }] });
  primeAuto(t);
  const { rec, pool } = smokeRecorder(); t.smoke = pool;
  t.s = 1477.85; t._extend();
  t.speed = 53.76701729495662 / 3.6; t.throttle = 0.23425362449991383; t.brake = 0;
  t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
  t.machine = { pile: 0.8301438144310196, rods: 0.5, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  const target = machineThrottle(t.engine, { auto: true, throttle: t.throttle, speed: t.speed, brake: t.brake, derailed: false });
  near(target, 0.35845, 0.001);
  t.update(0.05);
  assert.ok(t.brake > 0.35 && t.brake < 0.45, `the trace's brake after _drive: ${t.brake}`);
  near(t.machine.pile, 0.829, 0.001);
  assert.equal(t.pileLift, false, 'no pile lift on the transition into braking');
  assert.equal(t.safetyOpen, false, 'dome shut');
  assert.equal(t._safety.remainingS, 0, 'a rejected frame never starts a minimum');
  assert.equal(rec.filter(jet).length, 0, 'no safety jet even for one frame');
  // Steady braking through the hot approach: still nothing, brake or no.
  for (let i = 0; i < 20; i++) {
    t.update(0.05);
    assert.ok(t.brake > 0.3, `steady braking at step ${i}: ${t.brake}`);
    assert.equal(t.pileLift, false, `no lift under braking at step ${i}`);
    assert.equal(t.safetyOpen, false);
  }
  assert.ok(t.machine.pile > 0.6, `the pile is still hot: ${t.machine.pile}`);
  assert.equal(rec.filter(jet).length, 0, 'no safety jet through the braking');
  // Released: slow down under the limit, clear the brake and the excess lifts again.
  t.speed = 10; t.brake = 0; t.throttle = 0; t.machine.pile = 0.9;
  t._safety = { open: false, remainingS: 0 };
  t.update(0.05);
  assert.equal(t.brake, 0, 'brake released');
  assert.equal(t.pileLift, true, 'renewed lift after release');
  assert.equal(t.safetyOpen, true);
});

test('by hand the same excess lifts at once even with full brake, and cuts at equality', () => {
  const t = radium();
  t.pressure = 0; t.blowing = false; t.heat = 0;
  t.auto = false; t.throttle = 0; t.brake = 1; t.speed = 0;
  t.machine = { pile: 0.9, rods: 0, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  t.update(0.05);
  assert.equal(t.pileLift, true, 'manual lift ignores the brake');
  assert.equal(t.safetyOpen, true);
  assert.equal(t.speed, 0, 'still held at rest by the full brake');
  // Equality is not excess: 0.3 over a zero target closes immediately, no minimum holds it.
  t.machine.pile = 0.3;
  t._safety = { open: true, remainingS: 1 };
  t.update(0);
  assert.equal(t.pileLift, false, 'strict >: equality cuts the lift immediately');
  assert.equal(t.safetyOpen, false);
  assert.equal(t._safety.remainingS, 0);
});

test('an engine without the atomic drive leaves the pile safety untouched each update', () => {
  const t = radium();
  t.engine = { ...engineFor('train-loco-pacific') };   // no drive of its own: no pile safety
  t.machine = null;
  t.pressure = 0; t.blowing = false; t.heat = 0;
  primeAuto(t);
  const sentinel = { open: true, remainingS: 0.5 };
  t._safety = sentinel;
  t.speed = 10; t.throttle = 0; t.brake = 0;
  t.update(0.05);
  assert.equal(t._safety, sentinel, 'no safety object is allocated or replaced');
  assert.equal(sentinel.open, true, 'the old safety state is not touched');
  assert.equal(sentinel.remainingS, 0.5);
  assert.equal(t.pileLift, false);
  assert.equal(t.safetyOpen, false);
});

test('the auto-driver still pulls and runs by the cold piston law, not the pile', () => {
  const control = { ...queen }; delete control.drive;      // equal figures, ordinary piston engine
  for (const v of [0, 2, 10, 20, 35, 38]) for (const trailT of [0, 160]) {
    const cold = radium(); cold.auto = true; cold.trailT = trailT; cold.machine = { pile: 0, rods: 0, draught: 0.15 };
    const hot = radium(); hot.auto = true; hot.trailT = trailT; hot.machine = { pile: 1, rods: 1, draught: 1 };
    const pist = radium(); pist.engine = control; pist.auto = true; pist.trailT = trailT; primeAuto(pist);
    near(cold._pull(v), pistonPull(queen, v, trailT, false), 1e-12);
    near(hot._pull(v), cold._pull(v), 1e-12);
    near(hot._pull(v), pist._pull(v), 1e-12);
  }
  for (const pile of [0, 1]) {
    const t = radium(); primeAuto(t);
    t.machine.pile = pile; t.speed = 0; t.throttle = 0; t.brake = 0; t.pressure = 0;
    const pist = radium(); pist.engine = control; primeAuto(pist); pist.pressure = 0;
    for (let i = 0; i < 100; i++) { t.update(0.05); pist.update(0.05); }
    near(t.speed, pist.speed, 1e-12);              // the same 5 s under auto, cold or hot
    assert.ok(t.speed > 1, `the auto-driver moved it: ${t.speed}`);
  }
});

// --- Task 3a: the auto minimum, timing cleared on handover/wreck, and the rods' 0.6 m slide -------

const AUTO_EXCESS = sample({ auto: true });                           // pile 0.9, target 0.5
const AUTO_LOSS = sample({ auto: true, pile: 0.5, target: 0.5 });     // early loss of the excess
const AUTO_EQUAL = sample({ auto: true, pile: 0.6, target: 0.3 });    // 0.3 exactly: no excess

test('a rejected pre-brake frame starts no timer; the next genuine opening holds a full second', () => {
  const schedules = [
    { name: '0.05', dts: () => 0.05 },
    { name: '1/60', dts: () => 1 / 60 },
    { name: 'uneven with true pauses', dts: (i) => [0.04, 0, 0.01, 0, 0.013, 0.037, 0.006, 0.02][i % 8] },
  ];
  for (const { name, dts } of schedules) {
    const preBrake = sample({ auto: true, brakeIn: 0, brakeOut: 0.4 });
    let s = atomicSafety(null, preBrake, 0.05);
    assert.equal(s.open, false, `${name}: the transition into braking opens nothing`);
    assert.equal(s.remainingS, 0, `${name}: rejected frame starts no minimum`);
    // Two brake-free screens of the genuine excess; the first opens it.
    let pauses = 0;
    const d0 = dts(0);
    s = atomicSafety(s, AUTO_EXCESS, d0);
    assert.equal(s.open, true, `${name}: the first genuine brake-free sample opens`);
    let openTime = d0, maxDt = Math.max(0.05, d0), lastDt = d0;
    const d1 = dts(1);
    const before1 = { open: s.open, remainingS: s.remainingS };
    s = atomicSafety(s, AUTO_EXCESS, d1);
    assert.equal(s.open, true, `${name}: still open on the second`);
    if (d1 === 0) { pauses++; assert.deepEqual(s, before1, `${name}: zero dt leaves remaining unchanged`); }
    openTime += d1; lastDt = d1; maxDt = Math.max(maxDt, d1);
    // An early loss of excess does not close it before its full second.
    for (let i = 2; s.open; i++) {
      const dt = dts(i);
      const before = { open: s.open, remainingS: s.remainingS };
      s = atomicSafety(s, AUTO_LOSS, dt);
      if (dt === 0) {
        pauses++;
        assert.deepEqual(s, before, `${name}: zero dt leaves remaining unchanged on loss`);
      }
      if (s.open) { openTime += dt; lastDt = dt; maxDt = Math.max(maxDt, dt); }
      assert.ok(i < 500, `${name}: closed eventually`);
    }
    if (name.includes('pauses')) assert.ok(pauses >= 2, `${name}: real dt=0 frames were exercised (${pauses})`);
    assert.ok(openTime >= 1 - 1e-9, `${name}: held at least 1 s (${openTime})`);
    assert.ok(openTime < 1 + maxDt + 1e-9, `${name}: closed within one dt of 1 s (${openTime}, dt ${maxDt})`);
    assert.equal(s.remainingS, 0, `${name}: timer spent on closing`);
    const after = atomicSafety(s, AUTO_LOSS, 0.05);
    assert.equal(after.open, false, `${name}: stays closed`);
    assert.equal(after.remainingS, 0);
  }
});

test('a paused dt=0 frame advances neither the lift timer, vent, pile nor rods', () => {
  const t = radium(); primeAuto(t);
  t.s = 2000; t._extend();
  t.speed = topSpeed(t.engine, false) / 2; t.throttle = 0; t.brake = 0;
  t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
  t.machine = { pile: 0.9, rods: 0.5, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  t.update(0.05);                                    // auto lift opens, timer in hand
  t.throttle = 0; t.dir = -1;
  t.update(0);                                       // a change of reverser on a paused frame: vent
  t.machine.pile = 0.4; t.machine.rods = 0.3;        // pile and rods part-way to their targets
  const before = {
    remainingS: t._safety.remainingS, ventS: t.ventS, pile: t.machine.pile, rods: t.machine.rods,
  };
  assert.ok(before.remainingS > 0, 'a live lift timer');
  assert.ok(before.ventS > 0, 'a live vent');
  t.update(0);
  assert.equal(t._safety.remainingS, before.remainingS, 'the lift timer did not age');
  assert.equal(t.ventS, before.ventS, 'the vent did not age');
  assert.equal(t.machine.pile, before.pile, 'the pile did not move');
  assert.equal(t.machine.rods, before.rods, 'the rods did not move');
});

test('2 s of continuous excess ending at equality closes immediately, not a second later', () => {
  for (const dt of [0.05, 1 / 60]) {
    let s = atomicSafety(null, AUTO_EXCESS, dt);
    let t = dt;
    while (t < 2 - 1e-9) { s = atomicSafety(s, AUTO_EXCESS, dt); t += dt; }
    assert.equal(s.open, true, 'open through the 2 s of excess');
    const eq = atomicSafety(s, AUTO_EQUAL, dt);
    assert.equal(eq.open, false, `equality closes at once at dt ${dt}`);
    assert.equal(eq.remainingS, 0, 'no refreshed minimum remains');
  }
});

test('a brake 0.2 s after a genuine opening finishes only the second and stays shut under braking', () => {
  for (const dt of [0.05, 1 / 60]) {
    let s = atomicSafety(null, AUTO_EXCESS, dt);
    let openTime = dt, t = dt;
    assert.equal(s.open, true, 'opened');
    while (t < 0.2 - 1e-9) {
      s = atomicSafety(s, AUTO_EXCESS, dt);
      assert.equal(s.open, true, 'open before the brake');
      openTime += dt; t += dt;
    }
    assert.ok(openTime >= 0.2 - 1e-9 && openTime < 0.2 + dt + 1e-9);
    const braking = sample({ auto: true, brakeIn: 1, brakeOut: 1 });
    let closedAt = null, steps = 0;
    for (; steps < 200; steps++) {
      s = atomicSafety(s, braking, dt);
      if (s.open) {
        assert.equal(closedAt, null, 'never reopens under braking');
        openTime += dt;
      } else if (closedAt === null) closedAt = openTime;
    }
    assert.ok(closedAt !== null, 'closed while braking');
    assert.ok(closedAt >= 1 - 1e-9, `finished its full second (${closedAt})`);
    assert.ok(closedAt <= 1 + dt + 1e-9, `closed within a dt of 1 s (${closedAt})`);
    assert.equal(s.open, false, 'still closed after 200 braking frames');
    assert.equal(s.remainingS, 0);
  }
});

test('a handover, and a wreck, clear the auto timer at once', () => {
  const openOnAuto = () => {
    const t = radium(); primeAuto(t);
    t.s = 2000; t._extend();
    t.speed = topSpeed(t.engine, false) / 2; t.throttle = 0; t.brake = 0;
    t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
    t.machine = { pile: 0.9, rods: 0, draught: 0.15 };
    t._safety = { open: false, remainingS: 0 };
    t.update(0.05);
    assert.equal(t.pileLift, true, 'auto open');
    assert.ok(t._safety.remainingS > 0.9, `a minimum in hand: ${t._safety.remainingS}`);
    return t;
  };
  // Handover to the player with the regulator open: the manual rule has no excess, and the auto
  // minimum is gone, not carried across.
  const h = openOnAuto();
  h.auto = false; h.throttle = 1; h.brake = 0;
  h.update(0.05);
  assert.equal(h.pileLift, false, 'manual with the regulator open has no excess');
  assert.equal(h.safetyOpen, false);
  assert.equal(h._safety.remainingS, 0, 'handover cleared the auto timer');
  // A wreck closes the valves and clears the timer, even with the pile still hot.
  const w = openOnAuto();
  w.derail(1);
  w.update(0.05);
  assert.ok(w.derailed, 'wrecked');
  assert.equal(w.pileLift, false, 'wreck closes the pile lift');
  assert.equal(w.safetyOpen, false, 'wreck closes the dome');
  assert.equal(w._safety.remainingS, 0, 'wreck cleared the timer');
});

test('a wreck clears the dome and timer in the same call, keeping only ordinary boiler steam', () => {
  const hot = () => {
    const t = radium();
    t.pressure = 0; t.blowing = false; t.heat = 0;
    t.throttle = 0; t.brake = 0; t.speed = 0;
    t.machine = { pile: 0.9, rods: 0, draught: 0.15 };
    t._safety = { open: false, remainingS: 0 };
    t.update(0.05);
    assert.equal(t.pileLift, true, 'pile lift open before the wreck');
    t.ventS = 1.2;
    return t;
  };
  const t = hot();
  t.derail(1);                                     // no further update
  assert.equal(t.ventS, 0, 'derail clears the vent at once');
  assert.equal(t.pileLift, false, 'derail clears pileLift at once');
  assert.equal(t._safety.open, false, 'derail clears the lift state at once');
  assert.equal(t._safety.remainingS, 0, 'derail clears the timer at once');
  assert.equal(t.safetyOpen, false, 'dome shut at once when the boiler is not blowing');
  // With the ordinary boiler blowing, only the dome's own boiler reason remains open.
  const b = hot();
  b.blowing = true; b.pressure = 1;
  b.derail(1);
  assert.equal(b.pileLift, false, 'pile lift still cleared at once');
  assert.equal(b._safety.remainingS, 0);
  assert.equal(b.safetyOpen, true, 'ordinary boiler blowing keeps the dome open');
});

test('a handover on a wreck drops the pile silently: no vent and no safety jet', () => {
  const t = radium({ exhausts: [{ type: 'safety', positionM: [0, 4, 3] }] });
  const { rec, pool } = smokeRecorder();
  t.smoke = pool;
  t.pressure = 0; t.blowing = false; t.heat = 0;
  t.throttle = 0; t.brake = 0; t.speed = 10;
  t.machine = { pile: 0.9, rods: 0.5, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  t.ventS = 0;
  t.derail(1);
  t.auto = true; t.throttle = 0; t.brake = 0;      // a change of hands while derailed
  t.update(0.05);
  assert.ok(t.derailed, 'still wrecked');
  assert.equal(t.machine.pile, 0, 'the pile is dropped to the incoming regulator');
  assert.equal(t.ventS, 0, 'no vent is accepted while derailed');
  assert.equal(t.pileLift, false);
  assert.equal(t.safetyOpen, false, 'nothing is open');
  assert.equal(rec.filter(jet).length, 0, 'no safety jet from the wrecked handover');
});

const radiumSlide = () => {
  const model = queenModel();
  const part = new THREE.Object3D(); part.name = 'slidePart'; part.position.set(1, 2, 3); model.add(part);
  const coach = () => {
    const c = buildPackVehicle({ id: 'test-coach', kind: 'train', train: { lengthM: coachLengthM } }, queenModel());
    c.userData.weightT = 40;
    return c;
  };
  const track = buildTrack(DEFAULT_LAYOUT);
  const t = new Train(track, [buildPackVehicle({ id: 'test-queen', kind: 'train', train: {
    lengthM: atomicMeta.train.lengthM, wheelsets: [{ node: 'wheel', radiusM: 0.5 }],
    moving: [{ node: 'slidePart', kind: 'slide', axis: 'x', travelM: 0.6, by: 'rods' }],
  } }, model), ...[0, 0, 0, 0].map(coach)], []);
  t.engine = engineFor('train-loco-atomic');
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = 0; t.brake = 0; t.pressure = 0.5;
  t.update(0);
  return t;
};

test('the rods drive a real 0.6 m slide at the 1 s lag: 0.190 m after a second, 0.030 m at most a step', () => {
  const t = radiumSlide();
  primeAuto(t);
  const half = topSpeed(t.engine, false) / 2;
  // A controlled constant-speed fixture: cruise at half top with the shown regulator shut.
  t._drive = function () { this.throttle = 0; this.brake = 0; this.speed = half; };
  t.throttle = 0; t.brake = 0; t.speed = half;
  t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
  t.machine = { pile: 0.5, rods: 0, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  const part = t.lead.userData.moving[0];
  assert.equal(part.by, 'rods');
  assert.equal(part.travelM, 0.6);
  near(part.at, 0, 0);
  for (let i = 0; i < 20; i++) t.update(0.05);            // 1 s at the 0.5 target
  near(t.machine.rods, 0.5 * (1 - Math.exp(-1)), 1e-9);
  near(part.at, 0.190, 0.002);
  near(part.node.position.x - part.rest.x, part.at, 1e-12);
  assert.ok(part.at > 0.188 && part.at < 0.192, `slide after 1 s: ${part.at}`);
  // One 0.05 s step of full demand (rods target 1, from zero) moves it at most 0.030 m.
  const one = radiumSlide();
  one.auto = false; one.throttle = 1; one.brake = 0; one.speed = 0;
  one.machine = { pile: 0, rods: 0, draught: 0.15 };
  const p1 = one.lead.userData.moving[0];
  one.update(0.05);
  assert.ok(p1.at > 0 && p1.at <= 0.030, `one full step moved it ${p1.at} m`);
  near(p1.at, 0.6 * (1 - Math.exp(-0.05)), 1e-12);
});

// --- Task 3, Step 4: a change of hands, the vent's expiry, slopes and a hot stand -----------------

test('heated under full brake, shut and reversed in one frame: no kick, a real jet, a finite vent, then reverse', () => {
  const t = radium({ exhausts: [{ type: 'safety', positionM: [0, 4, 3] }] });
  const { rec, pool } = smokeRecorder(); t.smoke = pool;
  t.pressure = 0.2; t.blowing = false; t.heat = 0;
  assert.equal(t._hand, false); assert.equal(t._way, 1);
  t.throttle = 1; t.brake = 1;
  for (let i = 0; i < 720; i++) t.update(0.05);           // 36 s against full brake at a stand
  near(t.machine.pile, 0.9502, 0.001);
  assert.equal(t.s, 60); assert.equal(t.speed, 0);
  assert.equal(t.blowing, false, 'pressure stays low');
  const s0 = t.s;
  // Shut and reverse in the same frame, and release the brake.
  t.throttle = 0; t.dir = -1; t.brake = 0;
  t.update(0.05);
  assert.equal(t.s, s0, 'exact unchanged s: no backwards or forwards kick');
  assert.equal(t.speed, 0, 'still standing');
  assert.equal(t.machine.pile, 0, 'stored pile dropped exactly');
  assert.ok(Number.isFinite(t.ventS) && t.ventS > 2.3, `finite vent: ${t.ventS}`);
  near(t.ventS, 0.5 + 2 * (1 - Math.exp(-3)), 0.002);
  assert.equal(t.pileLift, false, 'no excess over a shut regulator');
  assert.equal(t.safetyOpen, true, 'the dome is open to the vent');
  assert.ok(rec.filter(jet).length >= 1, 'a real safety jet fired on the step');
  // Five seconds later the vent has aged away, the pressure is still low, and it is silent.
  for (let i = 0; i < 99; i++) t.update(0.05);
  assert.equal(t.ventS, 0, 'vent finite, ended by 5 s');
  assert.equal(t.s, s0);
  assert.equal(t.speed, 0);
  assert.equal(t.machine.pile, 0);
  assert.equal(t.blowing, false);
  assert.equal(t.safetyOpen, false, 'silent with low pressure');
  const jets = rec.filter(jet).length;
  assert.ok(jets > 0);
  for (let i = 0; i < 20; i++) t.update(0.05);
  assert.equal(rec.filter(jet).length, jets, 'no more jets once the vent has gone');
  // Open in reverse: it now moves backwards.
  t.throttle = 1;
  for (let i = 0; i < 100; i++) t.update(0.05);           // 5 s in reverse
  assert.ok(t.speed < 0, `reverse speed negative: ${t.speed}`);
  assert.ok(t.s < s0, `moved backwards: s ${t.s} from ${s0}`);
  assert.ok(!t.derailed);
});

test('stopped from 60 s full and held 10 s: no creep, level or descending with full brake', () => {
  // The level run after a full stop.
  const t = radium();
  t.pressure = 0;
  t.throttle = 1;
  for (let i = 0; i < 1200; i++) t.update(0.05);          // 60 s flat out
  t.throttle = 0; t.brake = 1;
  let stopped = false;
  for (let i = 0; i < 1000 && !stopped; i++) { t.update(0.05); stopped = t.speed === 0; }
  assert.ok(stopped, 'stopped under full brake');
  const s = t.s;
  for (let i = 0; i < 200; i++) t.update(0.05);           // 10 s held
  assert.equal(t.speed, 0, 'no creep on the level');
  assert.equal(t.s, s, 'exact unchanged s on the level');
  // A descending slope fixture: the same full brake must hold it against gravity.
  const down = radium();
  down.pressure = 0; down.throttle = 1; down.brake = 1;
  for (let i = 0; i < 720; i++) down.update(0.05);        // hot, standing
  down.throttle = 0;
  down._slope = () => -0.126;                             // a 12.6% descent, steeper than brake drag
  const sDown = down.s;
  for (let i = 0; i < 200; i++) down.update(0.05);        // 10 s at full brake
  assert.equal(down.speed, 0, 'full brake holds on a descent');
  assert.equal(down.s, sDown, 'no creep down the bank');
  // Sanity: without the brake the same fixture rolls away down the bank.
  const rolling = radium();
  rolling.pressure = 0; rolling.throttle = 0; rolling.brake = 0;
  rolling._slope = () => -0.126;
  const sRoll = rolling.s;
  for (let i = 0; i < 20; i++) rolling.update(0.05);
  assert.ok(rolling.s > sRoll, 'the descending fixture really rolls without its brake');
});

test('both changes of hands at speed with incoming zero drop the pile and vent it', () => {
  // Manual -> auto, the incoming regulator shut.
  const toAuto = radium();
  toAuto.speed = 10; toAuto.throttle = 0; toAuto.brake = 0;
  toAuto.machine = { pile: 0.7, rods: 0.5, draught: 0.15 };
  toAuto._safety = { open: false, remainingS: 0 };
  toAuto.pressure = 0; toAuto.blowing = false; toAuto.heat = 0; toAuto.ventS = 0;
  toAuto.auto = true;
  toAuto.update(0);
  assert.equal(toAuto.machine.pile, 0, 'manual -> auto drops the pile');
  near(toAuto.ventS, 0.5 + 2 * 0.7, 1e-9);
  assert.equal(toAuto.safetyOpen, true);
  assert.equal(toAuto.pileLift, false);
  // Auto -> manual, the incoming regulator shut and brake full on.
  const toManual = radium();
  primeAuto(toManual);
  toManual.speed = 10; toManual.machine = { pile: 0.7, rods: 0.5, draught: 0.15 };
  toManual._safety = { open: false, remainingS: 0 };
  toManual.pressure = 0; toManual.blowing = false; toManual.heat = 0; toManual.ventS = 0;
  toManual.auto = false; toManual.throttle = 0; toManual.brake = 1;
  toManual.update(0);
  assert.equal(toManual.machine.pile, 0, 'auto -> manual drops the pile');
  near(toManual.ventS, 0.5 + 2 * 0.7, 1e-9);
  assert.equal(toManual.safetyOpen, true);
  assert.equal(toManual.pileLift, false);
});

test('partial drops: 0.65 to 0.5 vents 0.8 s, 0.2 to 0.5 vents nothing and does not raise the pile', () => {
  const partial = (from) => {
    const t = radium();
    t.speed = 10; t.throttle = 0.5; t.dir = 1;
    t.machine = { pile: from, rods: 0.5, draught: 0.15 };
    t._safety = { open: false, remainingS: 0 };
    t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
    t.dir = -1;                                             // a change of the reverser at speed
    t.update(0);
    return t;
  };
  const down = partial(0.65);
  assert.equal(down.machine.pile, 0.5);
  near(down.ventS, 0.8, 0.05);                              // ± one 0.05 s step
  near(down.ventS, 0.8, 1e-12);
  assert.equal(down.safetyOpen, true);
  down.update(0.05);
  near(down.ventS, 0.75, 1e-9);
  const up = partial(0.2);
  assert.equal(up.machine.pile, 0.2, 'dropStored never raises the pile');
  assert.equal(up.ventS, 0, 'an upward request vents nothing');
  assert.equal(up.safetyOpen, false);
});

test('another loss during a vent keeps only the later expiry', () => {
  const t = radium();
  t.speed = 10; t.throttle = 0.5; t.dir = 1;
  t.machine = { pile: 0.65, rods: 0.5, draught: 0.15 };
  t._safety = { open: false, remainingS: 0 };
  t.pressure = 0; t.blowing = false; t.heat = 0; t.ventS = 0;
  t.dir = -1; t.update(0);                                 // vent 0.8 s
  near(t.ventS, 0.8, 1e-12);
  t.update(0.05); t.update(0.05);                          // 0.1 s aged: 0.7 s left
  near(t.ventS, 0.7, 1e-9);
  // A smaller loss offers 0.6 s: the first vent's later expiry stands.
  t.machine.pile = 0.55; t.dir = 1; t.update(0);
  near(t.ventS, 0.7, 1e-9);
  // A larger loss offers 0.9 s: it extends to that later expiry, not the sum.
  t.machine.pile = 0.7; t.dir = -1; t.update(0);
  near(t.ventS, 0.9, 1e-9);
});

test('no spontaneous vent on the first update or on a turbine transfer', () => {
  // The first update of a train with a preloaded machine drops nothing: no change of hands yet.
  const first = radium();
  first._hand = undefined; first._way = undefined;
  first.machine = { pile: 0.2, rods: 0.1, draught: 0.15 };
  first._safety = { open: false, remainingS: 0 };
  first.pressure = 0; first.blowing = false; first.heat = 0; first.ventS = 0;
  first.throttle = 0; first.brake = 0; first.speed = 0;
  first.update(0);
  assert.equal(first.ventS, 0, 'first update: no vent');
  assert.equal(first.safetyOpen, false);
  assert.equal(first.machine.pile, 0.2, 'the machine is kept on the first frame');
  assert.equal(first._hand, false);
  // A turbine transfer drops its stored steam but never makes pile steam vent.
  const turbine = radium();
  turbine.engine = { ...engineFor('train-loco-turbine') };
  turbine.machine = { revs: 0.5, steam: 0.8, draught: 0.5 };
  turbine.speed = 10; turbine._safety = { open: false, remainingS: 0 };
  turbine.pressure = 0; turbine.blowing = false; turbine.heat = 0; turbine.ventS = 0;
  turbine.auto = true; turbine.throttle = 0; turbine.brake = 0;
  turbine.update(0);
  assert.equal(turbine.machine.steam, 0, 'stored steam dropped as before');
  assert.equal(turbine.ventS, 0, 'no pile vent from a turbine transfer');
  assert.equal(turbine.safetyOpen, false);
  assert.equal(turbine.pileLift, false);
});

test('a hot stationary train shut with the brake released and no direction change does not start', () => {
  const t = radium();
  t.pressure = 0; t.throttle = 1; t.brake = 1;
  for (let i = 0; i < 720; i++) t.update(0.05);           // 36 s at a stand: pile 0.9502
  near(t.machine.pile, 0.9502, 0.001);
  const s0 = t.s;
  t.throttle = 0; t.brake = 0;                            // shut, brake off; dir and hand unchanged
  t.update(0.05);
  for (let i = 0; i < 100; i++) t.update(0.05);           // 5 s
  assert.equal(t.speed, 0, 'hot pile and a shut regulator do not start it');
  assert.equal(t.s, s0, 'exact unchanged s');
  assert.equal(t.ventS, 0, 'no drop: no change of hands or reverser');
  assert.ok(t.machine.pile > 0.3, `the pile is still hot: ${t.machine.pile}`);
  assert.equal(t.dir, 1, 'direction unchanged');
});

test('a change of hands with the pile up vents the dropped steam, visibly, and it ages away', () => {
  const t = radium();
  t.throttle = 1;
  for (let i = 0; i < 300; i++) t.update(0.05);       // 15 s: the pile has had its 12 s
  const pile = t.machine.pile;
  near(pile, 1 - Math.exp(-1.25), 0.001);             // 0.7135, as it is every run
  assert.ok(t.speed > 3 && t.speed < 8, `speed after 15 s: ${t.speed.toFixed(2)} m/s`);
  // The handover of src/main.js: throttle and brake to 0, then given to the auto-driver.
  t.auto = true; t.throttle = 0; t.brake = 0;
  t.update(0);
  assert.equal(t.machine.pile, 0);                    // dropped exactly, as the turbine's steam is
  near(t.ventS, 0.5 + 2 * pile, 1e-9);                // the drop buys half a second and twice itself
  assert.equal(t.safetyOpen, true);                   // the dome is open to it
  assert.equal(t.pileLift, false);                    // and it is not the pile's own lift
  // The vent ages with the simulation: 38 steps of 0.05 s still leave it, the 39th shuts it.
  for (let i = 0; i < 38; i++) t.update(0.05);
  assert.ok(t.ventS > 0, `still venting after 1.9 s: ${t.ventS}`);
  t.update(0.05);
  assert.equal(t.ventS, 0);
  assert.equal(t.safetyOpen, false);
  assert.ok(!t.derailed, 'never derailed');
});

// --- Task 3b: the traffic table ------------------------------------------------------------------
//
// The plan's acceptance runs: the default line run headless as the game's own ?warp= runs it —
// 3,010 s of the game's 0.05 s step, seeded as runWorld always is, two trains, the shunting yard
// working, the unaltered works train second. The subject runs first: the real pack and roster
// (train-loco-atomic's manifest length 23 m and engineFor('train-loco-atomic') from the start);
// without it the unaltered Ashby Belle control. The hand callback only samples the state after
// each update (runWorld calls it before the next one), and one read after the run returns gives
// the state after the last. Shares are over the first 60,000 positive updates (3,000 s), as the
// plan's table is; lengths are read over the whole 3,010 s, an interval still open at the end
// being reported, never counted among the completed.
import { sceneLayout } from '../tools/scene-layout.mjs';
import { runWorld } from '../tools/run-world.mjs';
import { planFleet } from '../src/fleet.js';

const traffic = async (service, asQueen) => {
  const layout = sceneLayout('default');
  const params = new URLSearchParams({ trains: '2', service });
  if (asQueen) params.set('loco', 'train-loco-atomic');
  const fleet = planFleet(layout, params, buildTrack(layout).lapM);
  if (asQueen) {
    assert.equal(fleet[0].locos[0], 'train-loco-atomic');
    assert.equal(engineFor(fleet[0].locos[0]).name, 'Radium Queen');
    assert.equal(JSON.parse(readFileSync(new URL('../packs/train-loco-atomic/manifest.json', import.meta.url), 'utf8')).train.lengthM, 23);
  }
  const frames = [];
  const read = t => frames.push({
    lift: t.pileLift, blow: t.blowing, union: t.safetyOpen, pile: t.machine ? t.machine.pile : 0,
    v: t.speed, throttle: t.throttle, brake: t.brake,
  });
  let subject = null, checked = false;
  fleet[0].hand = t => {
    if (asQueen && !checked) {
      checked = true;
      assert.equal(t.engine.name, 'Radium Queen');
      assert.equal(t.engine.drive, 'atomic');
      assert.equal(t.vehicles[0].userData.meta.id, 'train-loco-atomic');
      assert.equal(t.vehicles[0].userData.length, 23);
    }
    subject = t;
    read(t);                                     // the state after the previous update
  };
  const run = await runWorld({ layout, trains: fleet, seconds: 3010 });
  read(subject);                                 // one read after: the state after the last update
  return { run, frames };
};

const SHARE_FRAMES = 60000;      // the first 60,000 positive updates, as the plan's table is
const between = (x, lo, hi, what) => assert.ok(x >= lo && x <= hi, `${what}: ${x} not in [${lo}, ${hi}]`);

/** Pile-lift, boiler and union shares, starts and lengths, peak, cruising median, over the fins. */
const windows = frames => {
  const w = frames.slice(1, SHARE_FRAMES + 1), cutoffS = SHARE_FRAMES * 0.05;
  const intervals = key => {
    const out = []; let start = -1;
    for (let k = 1; k < frames.length; k++) {
      if (start < 0) { if (frames[k][key]) start = k; }
      else if (!frames[k][key]) { out.push({ startS: start * 0.05, lenS: (k - start) * 0.05 }); start = -1; }
    }
    if (start >= 0) out.push({ startS: start * 0.05, lenS: (frames.length - start) * 0.05, open: true });
    return out;
  };
  const within = key => intervals(key).filter(l => l.startS <= cutoffS + 1e-9);
  return {
    share: key => w.filter(f => f[key]).length / SHARE_FRAMES,
    starts: key => within(key).length,
    lengths: key => within(key).filter(l => !l.open).map(l => l.lenS),
    startS: key => within(key).map(l => l.startS),
    openAtEnd: key => within(key).filter(l => l.open).length,
    peakPile: w.reduce((m, f) => Math.max(m, f.pile), 0),
    // Cruising uses the controls before the step (frames[k-1]) and the upper median of the
    // ensuing pile samples (frames[k]), as the plan says.
    cruisePile: () => {
      const p = [];
      for (let k = 1; k <= SHARE_FRAMES; k++) {
        const pre = frames[k - 1], post = frames[k];
        if (pre.v > 0.25 && pre.throttle === 0 && pre.brake === 0) p.push(post.pile);
      }
      p.sort((a, b) => a - b);
      return p[p.length >> 1];
    },
    overFinsS: () => w.filter(f => f.pile > 0.6).length * 0.05,
    openAtCutoff: key => w.at(-1)[key],
    // Frames 1..60,000 end at 0.05..3,000.00 s: the frame ending at 3,000.00 belongs, the next
    // does not, so an open lift's observed length counts every true frame through 60,000.
    openLenAtCutoff: key => {
      let n = 0;
      for (let k = SHARE_FRAMES; k >= 1 && frames[k][key]; k--) n++;
      return n * 0.05;
    },
  };
};

test('the traffic table: the Queen in passenger service, beside the works train', async () => {
  const { run, frames } = await traffic('passenger', true);
  const s = windows(frames);
  assert.equal(run.clashes, 0, run.clashed || 'a clash');
  assert.deepEqual(run.derailed, [], 'a derailment');
  assert.equal((run.calls['Ashby Vale'] || {}).passenger, 8, 'Ashby Vale calls');
  assert.equal((run.calls['Thornfield'] || {}).passenger, 7, 'Thornfield calls');
  // The pile's own lifts: share, starts, completed lengths, peak, cruising median, time above 0.6.
  between(s.share('lift'), 0.0228, 0.0231, 'pile-lift share');
  assert.equal(s.starts('lift'), 8, 'pile-lift starts');
  const lens = s.lengths('lift');
  assert.equal(lens.length, 8, 'pile lifts completed by 3,010 s');
  assert.equal(s.openAtEnd('lift'), 0, 'no pile lift still open at 3,010 s');
  for (const len of lens) assert.ok(len >= 1, `a completed pile lift at least 1 s (${len.toFixed(2)} s)`);
  between(Math.min(...lens), 8.20, 8.30, 'the shortest completed pile lift');
  between(Math.max(...lens), 11.20, 11.30, 'the longest completed pile lift');
  between(s.peakPile, 0.979, 0.981, 'peak pile');
  between(s.cruisePile(), 0.337, 0.341, 'median cruising pile');
  between(s.overFinsS(), 1199, 1209, 'pile over the fins\' 0.6 (the plan\'s about 1,204 s, ±5 s)');
  // The boiler's own lifts (the old latch must never see the pile's as its own), and the union
  // of the two measured directly, to catch a missing or a doubled trigger.
  between(s.share('blow'), 0.0484, 0.0488, 'boiler share');
  assert.equal(s.starts('blow'), 36, 'ordinary boiler lifts');
  for (const len of s.lengths('blow')) between(len, 4.00, 4.10, 'an ordinary boiler lift');
  between(s.share('union'), 0.0713, 0.0718, 'union share');
  assert.equal(s.starts('union'), 44, 'union starts');
  // The last lift is open at the 3,000 s cutoff with the plan's observed 8.05 s there: the frame
  // ending at 3,000.00 belongs, the next does not (so an 8.15 s lift would fail this window).
  assert.equal(s.openAtCutoff('lift'), true, 'the last lift is open at the 3,000 s cutoff');
  between(s.openLenAtCutoff('lift'), 8.00, 8.10, 'observed length of the last lift at the 3,000 s cutoff');
  console.log('queen-passenger', JSON.stringify({
    pile: { s: +(s.share('lift') * 3000).toFixed(2), peak: +s.peakPile.toFixed(4), cruise: +s.cruisePile().toFixed(4), overFins: +s.overFinsS().toFixed(1), lens: lens.map(l => +l.toFixed(2)) },
    boiler: { s: +(s.share('blow') * 3000).toFixed(2), lens: s.lengths('blow').map(l => +l.toFixed(2)) },
    union: { s: +(s.share('union') * 3000).toFixed(2), starts: s.starts('union') },
  }));
});

test('the traffic table: the Queen running light, beside the works train', async () => {
  const { run, frames } = await traffic('light', true);
  const s = windows(frames);
  assert.equal(run.clashes, 0, run.clashed || 'a clash');
  assert.deepEqual(run.derailed, [], 'a derailment');
  assert.equal((run.calls['Ashby Vale'] || {}).light, undefined, 'Ashby Vale on light');
  assert.equal((run.calls['Thornfield'] || {}).light, undefined, 'Thornfield on light');
  between(s.share('lift'), 0.0093, 0.0096, 'pile-lift share');
  assert.equal(s.starts('lift'), 2, 'pile-lift starts');
  const at = s.startS('lift');
  between(at[0], 755.00, 755.20, 'the first light lift starts');
  between(at[1], 2230.90, 2231.10, 'the second light lift starts');
  const lens = s.lengths('lift');
  assert.equal(lens.length, 2, 'pile lifts completed by 3,010 s');
  assert.equal(s.openAtEnd('lift'), 0, 'no pile lift still open at 3,010 s');
  for (const len of lens) assert.ok(len >= 1, `a completed pile lift at least 1 s (${len.toFixed(2)} s)`);
  between(Math.min(...lens), 14.15, 14.25, 'the shorter completed light lift');
  between(Math.max(...lens), 14.15, 14.25, 'the longer completed light lift');
  between(s.peakPile, 0.992, 0.995, 'peak pile');
  between(s.cruisePile(), 0.267, 0.272, 'median cruising pile');
  between(s.overFinsS(), 1216, 1226, 'pile over the fins\' 0.6 (the plan\'s about 1,221 s, ±5 s)');
  between(s.share('blow'), 0.0335, 0.0340, 'boiler share');
  assert.equal(s.starts('blow'), 25, 'ordinary boiler lifts');
  for (const len of s.lengths('blow')) between(len, 4.00, 4.10, 'an ordinary boiler lift');
  between(s.share('union'), 0.0430, 0.0435, 'union share');
  assert.equal(s.starts('union'), 27, 'union starts');
  console.log('queen-light', JSON.stringify({
    pile: { s: +(s.share('lift') * 3000).toFixed(2), peak: +s.peakPile.toFixed(4), cruise: +s.cruisePile().toFixed(4), overFins: +s.overFinsS().toFixed(1), lens: lens.map(l => +l.toFixed(2)), at: at.map(a => +a.toFixed(2)) },
    boiler: { s: +(s.share('blow') * 3000).toFixed(2), lens: s.lengths('blow').map(l => +l.toFixed(2)) },
    union: { s: +(s.share('union') * 3000).toFixed(2), starts: s.starts('union') },
  }));
});

test('the traffic table: the Ashby Belle control in passenger service', async () => {
  const { run, frames } = await traffic('passenger', false);
  const s = windows(frames);
  assert.equal(run.clashes, 0, run.clashed || 'a clash');
  assert.deepEqual(run.derailed, [], 'a derailment');
  assert.equal((run.calls['Ashby Vale'] || {}).passenger, 8, 'Ashby Vale calls');
  assert.equal((run.calls['Thornfield'] || {}).passenger, 7, 'Thornfield calls');
  between(s.share('blow'), 0.0484, 0.0488, 'boiler share');
  assert.equal(s.starts('blow'), 36, 'ordinary boiler lifts');
  for (const len of s.lengths('blow')) between(len, 4.00, 4.10, 'an ordinary boiler lift');
  console.log('belle-passenger', JSON.stringify({
    boiler: { s: +(s.share('blow') * 3000).toFixed(2), lens: s.lengths('blow').map(l => +l.toFixed(2)) },
  }));
});

test('the traffic table: the Ashby Belle control running light', async () => {
  const { run, frames } = await traffic('light', false);
  const s = windows(frames);
  assert.equal(run.clashes, 0, run.clashed || 'a clash');
  assert.deepEqual(run.derailed, [], 'a derailment');
  assert.equal((run.calls['Ashby Vale'] || {}).light, undefined, 'Ashby Vale on light');
  assert.equal((run.calls['Thornfield'] || {}).light, undefined, 'Thornfield on light');
  between(s.share('blow'), 0.0349, 0.0353, 'boiler share');
  assert.equal(s.starts('blow'), 26, 'ordinary boiler lifts');
  for (const len of s.lengths('blow')) between(len, 4.00, 4.10, 'an ordinary boiler lift');
  console.log('belle-light', JSON.stringify({
    boiler: { s: +(s.share('blow') * 3000).toFixed(2), lens: s.lengths('blow').map(l => +l.toFixed(2)) },
  }));
});
