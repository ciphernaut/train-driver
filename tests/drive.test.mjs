// Tests for src/drive.js: the driving laws (piston as it was, the propeller law), the machine
// state, how a machine part moves, and the check on a pack's `moving` list. Pure, in Node.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OVERDRIVE, TOP_SPEED, DERAIL_PUSH, MACHINE, PROP, STATES, DRIVES,
  topSpeed, pistonPull, resistance, tipSpeed, derailPush, handPull, brakeHolds, stepMachine, machineThrottle, restMachine, partPose, checkMoving, takeMoving,
} from '../src/drive.js';
import { ROSTER, RANGE } from '../src/roster.js';
import { compile, DEFAULT_LAYOUT } from '../src/layout.js';
import { routeCurves } from '../tools/route-curves.mjs';

const pacific = ROSTER['train-loco-pacific'], gadfly = { ...ROSTER['train-loco-prop'], id: 'train-loco-prop' };
import { hasDrive } from '../src/drive.js';
const SPEEDS = [0, 0.3, 1, 2.5, 5, 10.2, 15, 22, 30, 36, 36.11, 37, 37.5, 40, 61, 75];
const LEN = 4.8;                 // the pack's lengthM (packs/train-loco-prop/manifest.json)
const net = compile(DEFAULT_LAYOUT);
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);

// Copied from src/train.js as it stands on master: the old `_pull` and `get top`, with
// THREE.MathUtils.clamp written out.
const LEGACY_OVERDRIVE = { power: 2.5, effort: 1.4, top: 1.7 };
const LEGACY_TOP_SPEED = 75;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
function legacyTop(engine, overdrive) {
  const top = engine ? engine.topKmh / 3.6 : 36;
  return Math.min(LEGACY_TOP_SPEED, overdrive ? top * LEGACY_OVERDRIVE.top : top);
}
function legacyPull(engine, v, trailT, overdrive) {
  const e = engine, od = overdrive;
  if (!e) return 0.45;
  const force = Math.min(e.effortKN * (od ? LEGACY_OVERDRIVE.effort : 1), e.powerKW * (od ? LEGACY_OVERDRIVE.power : 1) / Math.max(v, 1));   // kN
  const top = legacyTop(e, od);
  return force / (e.weightT + trailT) * clamp((top * 1.04 - v) / (top * 0.04), 0, 1);
}

function run(engine, { secs, dt = 1 / 60, throttle = 1, dir = 1, brake = 0, overdrive = false, speed = 0, from = 60 } = {}) {
  let machine = stepMachine(null, engine, { throttle: 0, derailed: false }, 0);
  let s = from, v = speed;
  const trace = [];
  const steps = Math.round(secs / dt);
  for (let i = 1; i <= steps; i++) {
    machine = stepMachine(machine, engine, { throttle, derailed: false }, dt);
    const pull = handPull(engine, { v: Math.abs(v), throttle, brake, dir, trailT: 0, overdrive, machine });
    if (v !== 0 || pull !== 0) v += dir * pull * dt;
    const drag = resistance(v, brake) * dt;
    v -= Math.sign(v) * Math.min(Math.abs(v), drag);
    s += v * dt;
    trace.push({ t: i * dt, s, v });
  }
  return { speed: v, trace, machine };
}

const firstOver = (trace, curves, engine) => curves.find(c => {
  const tip = tipSpeed(engine, c.radiusM);
  return trace.some(p => p.s >= c.fromM && p.s <= c.toM + LEN && p.v >= tip);
});
const firstTime = (trace, kmh) => {
  const p = trace.find(q => q.v * 3.6 >= kmh);
  return p ? p.t : Infinity;
};

test('the piston law is today\'s _pull to the last digit, for every roster engine, load and speed', () => {
  for (const e of [...Object.values(ROSTER), null]) for (const trail of [0, 49, 160, 420]) for (const od of [false, true]) for (const v of SPEEDS)
    assert.equal(pistonPull(e, v, trail, od), legacyPull(e, v, trail, od));
});
test('three figures worked out by hand', () => {
  assert.equal(pistonPull(pacific, 0, 160, false), 0.4682080924855491);
  assert.equal(pistonPull(pacific, 22, 160, false), 0.2165002627430373);
  assert.equal(pistonPull(pacific, 37, 160, false), 0.049511494598199306);
});
test('top speed is today\'s', () => {
  for (const e of [...Object.values(ROSTER), null]) for (const od of [false, true]) {
    assert.equal(topSpeed(e, od), legacyTop(e, od));
    assert.ok(topSpeed(e, od) <= TOP_SPEED);
  }
});
test('an engine with no drive, or an unknown one, is driven by the regulator times the piston law', () => {
  const unknown = ['nope', '__proto__', 'constructor', 'toString'].map(drive => ({ ...pacific, drive }));
  for (const e of [pacific, null, ...unknown]) for (const v of SPEEDS)
    assert.equal(handPull(e, { v, throttle: 0.6, brake: 1, dir: 1, trailT: 160, overdrive: false, machine: null }), 0.6 * legacyPull(e, v, 160, false));
});
test('resistance is today\'s expression', () => assert.equal(resistance(-30, 0.5), 0.012 + 0.5 * 1.1 + 0.00004 * 30 * 30));
test('an engine with a drive of its own is held at a stand by its brake full on', () => {
  assert.equal(brakeHolds(gadfly, { v: 0, brake: 1 }), true);
  assert.equal(brakeHolds(gadfly, { v: 0.01, brake: 1 }), false);   // rolling, however slowly
  assert.equal(brakeHolds(gadfly, { v: 0, brake: 0.999 }), false);  // brake not full on
  assert.equal(brakeHolds(pacific, { v: 0, brake: 1 }), false);     // no drive of its own
  assert.equal(brakeHolds(null, { v: 0, brake: 1 }), false);
  // The manual branch of _drive (src/train.js), as it stands: gravity against the way it is
  // going. A trolley on a 12.6% descent once rolled away with its brake full on.
  const fall = -9.81 * 0.126;                    // m/s^2, a descent in the direction of travel
  const roll = (engine, brake) => {
    let v = 0;
    for (let i = 0; i < 600; i++) {              // ten seconds
      const s = { v: Math.abs(v), throttle: 0, brake, dir: 1, trailT: 0, overdrive: false, machine: { revs: 1, draught: 1 } };
      const pull = handPull(engine, s);
      if (!brakeHolds(engine, s) && (v !== 0 || pull > fall)) v += pull / 60 - fall / 60;
    }
    return v;
  };
  assert.equal(roll(gadfly, 1), 0, 'the trolley does not roll away');
  assert.ok(roll(pacific, 1) > 1, 'a steam engine rolls down a bank, as it always did');
  assert.ok(roll(gadfly, 0) > 1, 'the trolley rolls down without its brake on');
});
test('tipping speed', () => {
  near(tipSpeed(gadfly, 144 * 0.287) * 3.6, 137.11, 0.01);
  near(tipSpeed(gadfly, 160 * 0.287) * 3.6, 144.53, 0.01);
  near(tipSpeed(pacific, 144 * 0.287) * 3.6, 177.0, 0.1);
});
test('tipsAt is read only as a finite number above zero; anything else is the usual limit', () => {
  for (const bad of ['0.6', Infinity, NaN, 0, -1, null]) {
    assert.equal(derailPush({ tipsAt: bad }), DERAIL_PUSH, `derailPush with tipsAt ${String(bad)}`);
    // A string "0.6" once passed a > 0 test, coerced, and derailed a train at 144 km/h on an R144.
    assert.ok(tipSpeed({ ...gadfly, tipsAt: bad }, 144 * 0.287) * 3.6 > 170, `tipSpeed with tipsAt ${String(bad)}`);
  }
  assert.equal(derailPush(gadfly), DERAIL_PUSH * 0.6);
  near(tipSpeed(gadfly, 144 * 0.287), Math.sqrt(derailPush(gadfly) * 144 * 0.287), 1e-12);
  for (const e of [pacific, null]) assert.equal(derailPush(e), DERAIL_PUSH);
});

test('the trolley: 20 km/h in about 10 s, 100 km/h in about 35 s', () => {
  const sixty = run(gadfly, { secs: 60, dt: 1 / 60 }).trace;
  const warp = run(gadfly, { secs: 60, dt: 0.05 }).trace;
  const s20 = firstTime(sixty, 20), s100 = firstTime(sixty, 100);
  const w20 = firstTime(warp, 20), w100 = firstTime(warp, 100);
  assert.ok(s20 >= 9 && s20 <= 11.5, `20 km/h at ${s20.toFixed(2)} s`);
  assert.ok(s100 >= 31 && s100 <= 37, `100 km/h at ${s100.toFixed(2)} s`);
  assert.ok(Math.abs(s20 - w20) <= 0.2, `20 km/h: ${s20.toFixed(2)} against ${w20.toFixed(2)} s`);
  assert.ok(Math.abs(s100 - w100) <= 0.2, `100 km/h: ${s100.toFixed(2)} against ${w100.toFixed(2)} s`);
});
test('flat out it settles above the R144 tipping speed and below the R160 one', () => {
  const kmh = run(gadfly, { secs: 300 }).speed * 3.6;
  assert.ok(kmh > 137.11 + 1 && kmh < 140 && kmh < 144.53 - 3, `${kmh}`);
});
test('poor at a stand, best at 40% of top speed, half thrust from 80%, nothing at top speed', () => {
  const top = topSpeed(gadfly, false), revs = { revs: 1, draught: 0.15 };
  const pull = v => handPull(gadfly, { v, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: revs });
  near(pull(0), 2 * 0.35 / 1.5, 1e-12);
  near(pull(0.4 * top), 30 / (0.4 * top) / 1.5, 1e-12);
  near(pull(0.9 * top), 0.5 * 30 / (0.9 * top) / 1.5, 1e-12);
  assert.ok(pull(0.4 * top) > pull(0.1 * top) && pull(0.4 * top) > pull(0.8 * top));
  assert.equal(pull(top), 0);
  assert.equal(pull(1.2 * top), 0);
  assert.equal(pull(75), 0);
});
test('at idle the propeller gives no thrust: regulator shut, it only coasts', () => {
  const idle = { revs: 0.25, draught: 0.15 };
  for (const dir of [1, -1]) for (const v of SPEEDS)
    assert.equal(handPull(gadfly, { v, throttle: 0, brake: 0, dir, trailT: 0, overdrive: false, machine: idle }), 0);
  const trace = run(gadfly, { secs: 30, throttle: 0, speed: 20 }).trace;
  assert.ok(trace.at(-1).v < 20 && trace.at(-1).v > 0, 'it coasts to a stop without thrust');
});
test('thrust answers the regulator about a second late', () => {
  const pullAfter = secs => {
    let m = stepMachine(null, gadfly, { throttle: 0, derailed: false }, 0);
    for (let t = 0; t < secs - 1e-9; t += 1 / 60) m = stepMachine(m, gadfly, { throttle: 1, derailed: false }, 1 / 60);
    return handPull(gadfly, { v: 0, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: false, machine: m });
  };
  const half = pullAfter(0.5), later = pullAfter(4);
  assert.ok(half < later * 0.5, `${half} against ${later}`);
  assert.ok(later > 0);
});
test('with the reverser back it creeps, never past 8 km/h', () => {
  const r = run(gadfly, { secs: 120, dir: -1 });
  const limit = 8 / 3.6;
  assert.ok(r.speed >= -limit && r.speed <= -1, `${r.speed * 3.6} km/h`);
  for (const p of r.trace) assert.ok(p.v >= -limit, `${p.v * 3.6} km/h at ${p.t.toFixed(2)} s`);
});
test('at a stand with the brake full on it does not move, whatever the revs', () => {
  assert.equal(handPull(gadfly, { v: 0, throttle: 1, brake: 1, dir: 1, trailT: 0, overdrive: false, machine: { revs: 1, draught: 1 } }), 0);
  assert.equal(handPull(gadfly, { v: 0, throttle: 1, brake: 1, dir: -1, trailT: 0, overdrive: false, machine: { revs: 1, draught: 1 } }), 0);
  const trace = run(gadfly, { secs: 60, speed: 27.8, throttle: 0, brake: 1 }).trace;
  const stop = trace.find(p => p.v === 0);
  assert.ok(stop, 'it stops');
  assert.ok(trace.at(-1).t - stop.t >= 30, 'then stays stopped for 30 s');
  for (const p of trace.filter(q => q.t >= stop.t)) assert.equal(p.v, 0);
});
test('any figures the card allows give a finite pull, never negative, and none at top speed', () => {
  for (const powerKW of RANGE.powerKW.slice(0, 2)) for (const effortKN of RANGE.effortKN.slice(0, 2))
    for (const topKmh of RANGE.topKmh.slice(0, 2)) for (const weightT of RANGE.weightT.slice(0, 2))
      for (const od of [false, true]) {
        const e = { ...gadfly, powerKW, effortKN, topKmh, weightT }, top = topSpeed(e, od);
        for (const v of [...SPEEDS, top]) {
          const pull = handPull(e, { v, throttle: 1, brake: 0, dir: 1, trailT: 0, overdrive: od, machine: { revs: 1, draught: 1 } });
          assert.ok(Number.isFinite(pull), `not finite: ${pull}`);
          assert.ok(pull >= 0, `negative: ${pull}`);
          if (v >= top) assert.equal(pull, 0, `${pull} at ${v} m/s, top ${top}`);
        }
      }
});

test('the line as planned: two R144 corners before the fast points', () => {
  const { curves, points } = routeCurves(net, { express: true });
  const fast = points.find(p => p.id === 'fastIn');
  assert.ok(fast, 'fastIn is on the route');
  near(fast.atM, 1774, 2);
  assert.equal(fast.leg, 'branch');
  const before = curves.filter(c => c.fromM < fast.atM);
  assert.equal(before.length, 2);
  near(before[0].fromM, 1079, 2); near(before[0].toM, 1144, 2); near(before[0].radiusStuds, 144, 1e-6);
  near(before[1].fromM, 1672, 2); near(before[1].toM, 1737, 2); near(before[1].radiusStuds, 144, 1e-6);
});
test('from the default start, flat out, it gets to the fast line and stays on round it', () => {
  const { curves, points } = routeCurves(net, { express: true, maxM: 16000 });
  const trace = run(gadfly, { secs: 400 }).trace;
  for (const c of curves) {
    const tip = tipSpeed(gadfly, c.radiusM);
    const bad = trace.find(p => p.s >= c.fromM && p.s <= c.toM + LEN && p.v >= tip);
    assert.equal(bad, undefined, `over the limit at ${bad?.s.toFixed(1)} m on curve ${c.fromM.toFixed(1)}-${c.toM.toFixed(1)} m, R${Math.round(c.radiusStuds)}`);
  }
  const tip144 = tipSpeed(gadfly, 144 * 0.287);
  const fast = points.find(p => p.id === 'fastIn');
  assert.ok(fast, 'the route takes fastIn');
  const crossing = trace.find(p => p.v >= tip144);
  assert.ok(crossing, 'it reaches the tipping speed');
  assert.ok(crossing.s > fast.atM, `first reached tipping speed at ${crossing.s.toFixed(1)} m, not beyond fastIn at ${fast.atM.toFixed(1)} m`);
  const clear = trace.find(p => p.s >= 1737 + LEN);
  assert.ok(clear, 'it reaches the end of the second corner');
  assert.ok((tip144 - clear.v) * 3.6 >= 0.8, `${((tip144 - clear.v) * 3.6).toFixed(2)} km/h under the tipping speed`);
});
test('held to the main line it comes off at the corner at 2,816 m', () => {
  const { curves } = routeCurves(net, { express: true, held: ['fastIn'] });
  const trace = run(gadfly, { secs: 400 }).trace;
  const c = firstOver(trace, curves, gadfly);
  assert.ok(c, 'a curve is over the limit');
  near(c.fromM, 2816, 2);
});
test('in overdrive it comes off at the first corner, at 1,079 m', () => {
  const { curves } = routeCurves(net, { express: true });
  const trace = run(gadfly, { secs: 200, overdrive: true }).trace;
  const c = firstOver(trace, curves, gadfly);
  assert.ok(c, 'a curve is over the limit');
  near(c.fromM, 1079, 2);
});
test('the same at the warp\'s step of 0.05 s', () => {
  const dt = 0.05;
  const { curves, points } = routeCurves(net, { express: true, maxM: 16000 });
  const trace = run(gadfly, { secs: 400, dt }).trace;
  for (const c of curves) {
    const tip = tipSpeed(gadfly, c.radiusM);
    const bad = trace.find(p => p.s >= c.fromM && p.s <= c.toM + LEN && p.v >= tip);
    assert.equal(bad, undefined, `over the limit at ${bad?.s.toFixed(1)} m on curve ${c.fromM.toFixed(1)}-${c.toM.toFixed(1)} m, R${Math.round(c.radiusStuds)}`);
  }
  const tip144 = tipSpeed(gadfly, 144 * 0.287);
  const fast = points.find(p => p.id === 'fastIn');
  assert.ok(fast, 'the route takes fastIn');
  const crossing = trace.find(p => p.v >= tip144);
  assert.ok(crossing, 'it reaches the tipping speed');
  assert.ok(crossing.s > fast.atM, `first reached tipping speed at ${crossing.s.toFixed(1)} m, not beyond fastIn at ${fast.atM.toFixed(1)} m`);
  const clear = trace.find(p => p.s >= 1737 + LEN);
  assert.ok(clear, 'it reaches the end of the second corner');
  assert.ok((tip144 - clear.v) * 3.6 >= 0.8, `${((tip144 - clear.v) * 3.6).toFixed(2)} km/h under the tipping speed`);
  const held = firstOver(run(gadfly, { secs: 400, dt }).trace, routeCurves(net, { express: true, held: ['fastIn'] }).curves, gadfly);
  assert.ok(held, 'a curve is over the limit on the main line');
  near(held.fromM, 2816, 2);
  const od = firstOver(run(gadfly, { secs: 200, dt, overdrive: true }).trace, routeCurves(net, { express: true }).curves, gadfly);
  assert.ok(od, 'a curve is over the limit in overdrive');
  near(od.fromM, 1079, 2);
});

test('a new machine starts at its targets', () => assert.deepEqual(stepMachine(null, gadfly, { throttle: 0, derailed: false }, 0), { revs: 0.25, draught: 0.15 }));
test('the machine an engine has at rest is the state a new train is given', () => {
  assert.deepEqual(restMachine(gadfly), { revs: 0.25, draught: 0.15 });
  assert.deepEqual(restMachine(pacific), { revs: 0, draught: 0.15 });
  for (const e of [gadfly, pacific])
    assert.deepEqual(restMachine(e), stepMachine(null, e, { throttle: 0, derailed: false }, 0));
});
test('revs follow the regulator a second behind', () => {
  let m = stepMachine(null, gadfly, { throttle: 0, derailed: false }, 0);
  for (let i = 0; i < 60; i++) m = stepMachine(m, gadfly, { throttle: 1, derailed: false }, 1 / 60);
  near(m.revs, 0.25 + 0.75 * (1 - Math.exp(-1)), 1e-6);
});
test('an engine with no prop has no revs, and its draught follows two seconds behind', () => {
  let m = stepMachine(null, pacific, { throttle: 0, derailed: false }, 0);
  assert.equal(m.revs, 0);
  near(m.draught, 0.15);
  for (let i = 0; i < 120; i++) {
    m = stepMachine(m, pacific, { throttle: 1, derailed: false }, 1 / 60);
    assert.equal(m.revs, 0);
  }
  near(m.draught, 0.15 + 0.85 * (1 - Math.exp(-1)), 1e-6);
});
test('derailed, everything runs down to nothing', () => {
  let m = stepMachine(null, gadfly, { throttle: 0, derailed: false }, 0);
  for (let i = 0; i < 1800; i++) m = stepMachine(m, gadfly, { throttle: 1, derailed: false }, 1 / 60);
  for (let i = 0; i < 1800; i++) m = stepMachine(m, gadfly, { throttle: 1, derailed: true }, 1 / 60);
  assert.ok(m.revs < 0.001 && m.draught < 0.001, `${m.revs}, ${m.draught}`);
});
test('a frame of no time, and a long one, keep every state finite and within 0..1', () => {
  for (const engine of [gadfly, pacific]) for (const dt of [0, 0.1, 5]) for (const derailed of [false, true]) {
    let m = stepMachine(null, engine, { throttle: 0, derailed: false }, 0);
    m = stepMachine(m, engine, { throttle: 1, derailed }, dt);
    assert.ok(Number.isFinite(m.revs) && m.revs >= 0 && m.revs <= 1, `revs ${m.revs}`);
    assert.ok(Number.isFinite(m.draught) && m.draught >= 0 && m.draught <= 1, `draught ${m.draught}`);
  }
});
test('how a part moves', () => {
  near(partPose({ kind: 'spin', perMin: 900 }, 0, 1, 1 / 60).turn, Math.PI / 2);
  near(partPose({ kind: 'spin', perMin: 900 }, 0, 0.25, 1 / 60).turn, Math.PI / 8);
  near(partPose({ kind: 'slide', travelM: 0.6 }, 0, 0.5, 1).shift, 0.3);
  near(partPose({ kind: 'rock', perMin: 60, swing: 10 }, 0, 1, 0.25).turn, 10 * Math.PI / 180);
  let phase = 0;
  for (let i = 0; i < 10000; i++) {
    const p = partPose({ kind: 'spin', perMin: 900 }, phase, 1, 1 / 60);
    phase = p.phase;
    assert.ok(phase >= 0 && phase <= 2 * Math.PI, `phase ${phase}`);
  }
  const still = partPose({ kind: 'spin', perMin: 900 }, 0, 0, 1);
  assert.equal(still.phase, 0); near(still.turn, 0);
  const slide = partPose({ kind: 'slide', perMin: 60, swing: 10 }, 0, 1, 0.25);
  near(slide.phase, Math.PI / 2); near(slide.shift, 10);
});
test('a part keeps its configured phase apart from its running phase', () => {
  // The configured `phase` (degrees) is where in its cycle a part starts; the running phase is
  // how far round it has got. A frame of no time leaves every part exactly where it was.
  const rock = { kind: 'rock', perMin: 60, swing: 10, phase: 90 };
  const first = partPose(rock, 0, 0.6, 0);
  near(first.turn, 10 * Math.PI / 180);                       // starts swung, not at nought
  const second = partPose(rock, first.phase, 0.6, 0);
  assert.equal(second.turn, first.turn);                      // an oscillating slide does not creep either
  const spin = { kind: 'spin', perMin: 900, phase: 90 };
  near(partPose(spin, 0, 1, 0).turn, Math.PI / 2);            // a spin starts at its phase too
  near(partPose(spin, 2, 1, 0).turn, 2 + Math.PI / 2);
  const slide = { kind: 'slide', perMin: 60, swing: 0.2, phase: 30 };
  const s = partPose(slide, 0, 1, 0);
  near(s.shift, 0.2 * Math.sin(Math.PI / 6));
  assert.equal(partPose(slide, s.phase, 1, 0).shift, s.shift);
});
test('a moving list is checked as a whole, once: the first entry for a node is kept and the rest dropped', () => {
  const spin = { node: 'fan', kind: 'spin', axis: 'y', by: 'revs', perMin: 900 };
  const rock = { node: 'fan', kind: 'rock', axis: 'y', by: 'draught', perMin: 30, swing: 5 };
  const { parts, problems } = takeMoving([spin, rock]);
  assert.deepEqual(parts, [spin]);
  assert.deepEqual(problems, ['fan: node "fan" is listed twice']);
  const taken = takeMoving([{ ...spin, node: 'rods' }], ['rods']);
  assert.deepEqual(taken.parts, []);
  assert.deepEqual(taken.problems, ['rods: node "rods" is already taken']);
  const shape = takeMoving(spin);                             // a list that is not a list: no parts, no exception
  assert.deepEqual(shape, { parts: [], problems: ['moving is not a list'] });
  const absent = takeMoving(undefined);                       // no `moving` at all: no parts, and nothing wrong
  assert.deepEqual(absent, { parts: [], problems: [] });
});
test('a frame of no time leaves every part and every machine state exactly where it was', () => {
  const parts = [
    [{ kind: 'spin', perMin: 900 }, 1.25, 0.8, p => p.turn, 1.25],
    [{ kind: 'rock', perMin: 60, swing: 10, phase: 20 }, 2.5, 0.6, p => p.turn, 10 * Math.PI / 180 * Math.sin(2.5 + 20 * Math.PI / 180)],
    [{ kind: 'slide', travelM: 0.6 }, 0.4, 0.5, p => p.shift, 0.3],
    [{ kind: 'slide', perMin: 60, swing: 0.2, phase: 30 }, 3, 0.7, p => p.shift, 0.2 * Math.sin(3 + 30 * Math.PI / 180)],
  ];
  for (const [spec, phase, value, angleOf, expected] of parts) {
    const pose = partPose(spec, phase, value, 0);
    assert.equal(pose.phase, phase);
    near(angleOf(pose), expected, 1e-12);
  }
  for (const engine of [gadfly, pacific]) {
    let m = stepMachine(null, engine, { throttle: 0, derailed: false }, 0);
    for (let i = 0; i < 20; i++) m = stepMachine(m, engine, { throttle: 0.7, derailed: false }, 1 / 60);
    const before = { ...m };
    const after = stepMachine(m, engine, { throttle: 1, derailed: true }, 0);
    assert.equal(after.revs, before.revs);
    assert.equal(after.draught, before.draught);
    assert.deepEqual(after, before);
  }
});
test('a frame of 0.1 s advances a spin by its rate times 0.1 s and never more', () => {
  const spec = { kind: 'spin', perMin: 60 };
  const rate = 2 * Math.PI * 60 / 60;                 // radians a second at state 1
  const at1 = partPose(spec, 0, 1, 0.1);
  near(at1.phase, rate * 0.1, 1e-12);
  near(at1.turn, rate * 0.1, 1e-12);
  const at0 = partPose(spec, 0.75, 0, 0.1);
  assert.equal(at0.phase, 0.75);
  assert.equal(at0.turn, 0.75);
  for (const value of [0, 0.25, 0.5, 1]) for (const dt of [0, 0.05, 0.1]) {
    const p = partPose(spec, 0, value, dt);
    near(p.phase, rate * value * dt, 1e-12);
    assert.ok(p.phase <= rate * dt + 1e-12, `${p.phase} exceeds ${rate * dt}`);
  }
});
test('the mover never returns a non-finite value for anything checkMoving accepts', () => {
  const specs = [
    { node: 's1', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 },
    { node: 's2', kind: 'spin', axis: 'x', by: 'throttle', perMin: -120 },
    { node: 'r1', kind: 'rock', axis: 'y', by: 'draught', perMin: 60, swing: 10 },
    { node: 'r2', kind: 'rock', axis: 'y', by: 'revs', perMin: -30, swing: -5, phase: 45 },
    { node: 'l1', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 },
    { node: 'l2', kind: 'slide', axis: 'z', by: 'revs', perMin: 20, swing: 0.2, phase: -90 },
  ];
  assert.deepEqual(checkMoving(specs), []);
  for (const spec of specs) for (const phase of [0, 0.5, 5.5]) for (const value of [0, 0.3, 1]) for (const dt of [0, 1 / 60, 0.1, 1]) {
    const pose = partPose(spec, phase, value, dt);
    assert.ok(Number.isFinite(pose.phase), `${spec.node} phase ${pose.phase}`);
    assert.ok(Number.isFinite(pose.turn ?? pose.shift), `${spec.node} pose ${JSON.stringify(pose)}`);
  }
});
test('what is wrong with a moving list is said in words; a good one has nothing wrong', () => {
  assert.deepEqual(checkMoving([{ node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 }, { node: 'rods', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 }]), []);
  assert.deepEqual(checkMoving([]), []);
  const worth = (list, node, taken) => {
    const problems = checkMoving(list, taken);
    assert.equal(problems.length, 1, `${problems.join('; ')}`);
    if (node) assert.match(problems[0], new RegExp(node));
    return problems[0];
  };
  worth([{ node: 'propeller', kind: 'spin', axis: 'z', by: 'pile', perMin: 900 }], 'propeller');
  worth([{ node: 'wobblepart', kind: 'wobble', axis: 'z', by: 'revs', perMin: 900 }], 'wobblepart');
  worth([{ node: 'axispart', kind: 'spin', axis: 'w', by: 'revs', perMin: 900 }], 'axispart');
  worth([{ node: 'noper', kind: 'spin', axis: 'z', by: 'revs' }], 'noper');
  worth([{ node: 'rods', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 }, { node: 'rods', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 }], 'rods');
  worth([{ node: 'rods', kind: 'slide', axis: 'y', by: 'throttle', travelM: 0.6 }], 'rods', ['rods']);
  worth({ node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 });
  worth([{ node: 'emptyrock', kind: 'rock', axis: 'x', by: 'revs', perMin: 10 }], 'emptyrock');
  worth([{ node: 'emptyslide', kind: 'slide', axis: 'x', by: 'revs' }], 'emptyslide');
  worth([{ node: 'badslide', kind: 'slide', axis: 'y', by: 'throttle', travelM: 'bad' }], 'badslide');
  worth([{ node: 'badphase', kind: 'rock', axis: 'x', by: 'revs', perMin: 10, swing: 5, phase: 'bad' }], 'badphase');
});
// The auto-driver shows its regulator as dv / (push * dt), which is 0 at a steady speed, so the
// machine would idle while cruising. machineThrottle is the regulator the machine follows instead.
test('on auto a driven machine follows the regulator that would hold its speed', () => {
  // stepMachine maps a regulator r to revs by max(MACHINE.idle, r), so the machine settles at
  // exactly the train's share of its top speed: the trolley at a steady 100 km/h of its 140,
  // shown throttle 0 (dv = 0 at steady speed), settles at 100/140 — well above the idle 0.25
  // a shown throttle of 0 would hold it at.
  const settle = 100 / 140;
  let m = { revs: MACHINE.idle, draught: MACHINE.stand };
  for (let i = 0; i < 1800; i++)   // 30 s: the revs lag (MACHINE.revsS = 1 s) has gone
    m = stepMachine(m, gadfly, {
      throttle: machineThrottle(gadfly, { auto: true, throttle: 0, speed: 100 / 3.6, brake: 0, derailed: false }),
      derailed: false,
    }, 1 / 60);
  near(m.revs, settle, 1e-4);
});

test('braking, or standing, the shown throttle alone', () => {
  assert.equal(machineThrottle(gadfly, { auto: true, throttle: 0, speed: 100 / 3.6, brake: 0.5, derailed: false }), 0);
  assert.equal(machineThrottle(gadfly, { auto: true, throttle: 0, speed: 0, brake: 1, derailed: false }), 0);
  assert.equal(machineThrottle(gadfly, { auto: true, throttle: 0.3, speed: 100 / 3.6, brake: 0, derailed: true }), 0.3);
  // Braking, the machine falls to idle: it does not hold its share through the stop.
  let m = { revs: 100 / 140, draught: MACHINE.stand };
  for (let i = 0; i < 1800; i++)
    m = stepMachine(m, gadfly, {
      throttle: machineThrottle(gadfly, { auto: true, throttle: 0, speed: 100 / 3.6, brake: 0.5, derailed: false }),
      derailed: false,
    }, 1 / 60);
  near(m.revs, MACHINE.idle, 1e-4);
});

test('a driven machine\'s cruising regulator is never NaN', () => {
  // An engine with no top speed to its name (topKmh 0, missing or NaN) has no share to hold:
  // on auto, not braking, the regulator the machine follows is the shown one alone, finite.
  for (const topKmh of [0, undefined, NaN]) {
    const e = { ...gadfly, topKmh };
    for (const speed of [0, 12]) {
      const got = machineThrottle(e, { auto: true, throttle: 0.4, speed, brake: 0, derailed: false });
      assert.ok(Number.isFinite(got), `topKmh ${topKmh}, speed ${speed}: ${got}`);
      assert.equal(got, 0.4);
    }
  }
  // A train with a real top speed making an infinite speed holds the machine flat out.
  assert.equal(machineThrottle(gadfly, { auto: true, throttle: 0, speed: Infinity, brake: 0, derailed: false }), 1);
});

test('an engine without a drive is fed exactly what it was fed before, and the player\'s hand is unchanged', () => {
  const was = (machine, engine, s, dt) => stepMachine(machine, engine, { throttle: s.throttle, derailed: s.derailed }, dt);
  for (const e of [pacific, null]) for (const throttle of [0, 0.2, 1]) {
    let a = { revs: 0.4, draught: 0.3 }, b = { ...a };
    for (let i = 0; i < 10; i++) {
      const s = { auto: true, throttle, speed: 100 / 3.6, brake: 0, derailed: false };
      a = stepMachine(a, e, { throttle: machineThrottle(e, s), derailed: s.derailed }, 1 / 60);
      b = was(b, e, s, 1 / 60);
    }
    assert.deepEqual(a, b);
  }
  // Under the player's hand the rule is not used: the regulator shown is the regulator followed.
  for (const throttle of [0, 0.2, 1]) for (const speed of [0, 100 / 3.6, -100 / 3.6])
    assert.equal(machineThrottle(gadfly, { auto: false, throttle, speed, brake: 0, derailed: false }), throttle);
});

test('the roster: Gadfly is a prop, tips at 0.6, and its figures are inside RANGE', () => {  const entry = ROSTER['train-loco-prop'];
  assert.ok(entry, 'Gadfly is in the roster');
  assert.equal(entry.drive, 'prop');
  assert.equal(entry.tipsAt, 0.6);
  assert.deepEqual({ powerKW: entry.powerKW, effortKN: entry.effortKN, topKmh: entry.topKmh, weightT: entry.weightT },
    { powerKW: 30, effortKN: 2, topKmh: 140, weightT: 1.5 });
  for (const f of Object.keys(RANGE)) {
    const [lo, hi, step] = RANGE[f], x = entry[f];
    assert.ok(x >= lo && x <= hi, `${f} ${x} is inside ${lo}..${hi}`);
    near((x - lo) / step, Math.round((x - lo) / step), 1e-9);
  }
  const older = {
    'train-loco-pacific': [1648, 162, 130, 186],
    'train-loco-garratt': [1400, 203, 80, 155],
    'train-loco-steampunk': [2240, 137, 181, 244],
    'train-loco-saddle': [520, 106, 65, 49],
    'train-crane-steam': [260, 60, 60, 90],
    'train-br01': [1648, 162, 130, 186],
    'train-loco-soviet': [2000, 234, 115, 133],
  };
  for (const [id, figures] of Object.entries(older)) {
    const e = ROSTER[id];
    assert.deepEqual([e.powerKW, e.effortKN, e.topKmh, e.weightT], figures, id);
  }
  assert.deepEqual(RANGE, { powerKW: [20, 6000, 2], effortKN: [1, 500, 1], topKmh: [20, 250, 5], weightT: [1, 400, 0.5] });
  assert.deepEqual(STATES, ['revs', 'draught']);
  assert.deepEqual(DRIVES, { prop: 'propeller' });
  assert.deepEqual(OVERDRIVE, { power: 2.5, effort: 1.4, top: 1.7 });
  assert.deepEqual(MACHINE, { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2 });
  assert.deepEqual(PROP, { stall: 0.35, peakAt: 0.4, easeFrom: 0.72, easeTo: 0.8, eased: 0.5, fade: 0.04, creep: 0.15, creepKmh: 8 });
});

// Today's stepMachine, copied before the change (as it stood at 55a74d3): the table must give
// the same numbers to the last digit.
const LEGACY_MACHINE = { idle: 0.25, revsS: 1, stand: 0.15, draughtS: 2 };
function legacyStep(machine, engine, s, dt) {
  const prop = engine?.drive === 'prop';
  const throttle = clamp(s.throttle || 0, 0, 1);
  const draughtTarget = s.derailed ? 0 : Math.max(LEGACY_MACHINE.stand, throttle);
  const revsTarget = prop && !s.derailed ? Math.max(LEGACY_MACHINE.idle, throttle) : 0;
  if (!machine) return { revs: revsTarget, draught: draughtTarget };
  const kR = 1 - Math.exp(-dt / LEGACY_MACHINE.revsS), kD = 1 - Math.exp(-dt / LEGACY_MACHINE.draughtS);
  machine.revs += (revsTarget - machine.revs) * kR;
  machine.draught += (draughtTarget - machine.draught) * kD;
  return machine;
}
test('the table steps every roster engine exactly as the branches did', () => {
  for (const [id, e] of Object.entries(ROSTER)) for (const dt of [0, 1 / 60, 0.05, 0.1]) {
    let a = null, b = null;
    for (let i = 0; i < 400; i++) {
      const s = { throttle: [0, 0.3, 1, 0.6, -1, 2, NaN, undefined][i >> 5 & 7], derailed: i > 350, speed: i * 0.1 };
      a = legacyStep(a, e, s, dt); b = stepMachine(b, e, s, dt);
      assert.deepEqual(b, a, `${id} dt ${dt} frame ${i}`);
    }
  }
});
test('a machine has exactly the keys of its drive', () => {
  assert.deepEqual(Object.keys(restMachine(gadfly)).sort(), ['draught', 'revs']);
  assert.deepEqual(Object.keys(restMachine(pacific)).sort(), ['draught', 'revs']);
  assert.deepEqual(Object.keys(restMachine({ ...pacific, drive: 'nope' })).sort(), ['draught', 'revs']);
});
test('one test of "has a drive"', () => {
  assert.equal(hasDrive(gadfly), true);
  for (const e of [null, undefined, {}, pacific, { drive: 'nope' }, { drive: 'constructor' }, { drive: '' }, { drive: ['prop'] }, { drive: 7 }, { drive: true }]) assert.equal(hasDrive(e), false);
});
test('on auto, an engine whose drive the table does not have is fed the shown throttle', () => {
  for (const drive of ['nope', 'constructor', 7, true]) assert.equal(machineThrottle({ ...gadfly, drive }, { auto: true, throttle: 0.1, speed: 30, brake: 0 }), 0.1);
  assert.ok(machineThrottle(gadfly, { auto: true, throttle: 0.1, speed: 30, brake: 0 }) > 0.7);
});
