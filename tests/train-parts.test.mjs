// Tests for the engine side of machine parts (src/train.js): the pack loader and how a part in
// a swinging truck composes with it. three.js works in Node without a renderer, so a stub scene
// graph (a Group built here) stands for the loaded model, and a real compiled track stands for
// the line.
import test from 'node:test';
import assert from './assert.mjs';
import * as THREE from 'three';
import { buildPackVehicle, Train, standIn, disposeVehicle } from '../src/train.js';
import { DEFAULT_LAYOUT, locate } from '../src/layout.js';
import { buildTrack } from '../src/world.js';
import { daylight } from '../src/daylight.js';
import { Sky } from '../src/sky.js';

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not within ${tol} of ${b}`);
// A model with one moving node in it, as a pack's model would be.
const model = () => {
  const m = new THREE.Group();
  for (const n of ['body', 'fan']) { const o = new THREE.Object3D(); o.name = n; o.position.y = 1; m.add(o); }
  return m;
};
const vehicle = train => buildPackVehicle({ id: 'test', kind: 'train', train }, model());

test('the loader keeps a part\'s configured phase apart from its running phase', () => {
  const v = vehicle({ lengthM: 6, moving: [{ node: 'fan', kind: 'rock', axis: 'y', by: 'revs', perMin: 30, swing: 10, phase: 90 }] });
  const [p] = v.userData.moving;
  assert.equal(p.phase, 90);        // configured, in degrees, not overwritten by the running 0
  assert.equal(p.run, 0);
  assert.equal(p.at, 0);
});

test('a moving list that is not a list gives no parts and warns once, and a node twice keeps its first entry', () => {
  const warns = [], was = console.warn;
  console.warn = m => warns.push(m);
  try {
    const shape = vehicle({ lengthM: 6, moving: { node: 'fan', kind: 'spin', axis: 'y', by: 'revs', perMin: 30 } });
    assert.deepEqual(shape.userData.moving, []);
    const before = warns.length;
    const none = vehicle({ lengthM: 6 });                     // no `moving` at all: no warning
    assert.deepEqual(none.userData.moving, []);
    assert.equal(warns.length, before);
    const twice = vehicle({ lengthM: 6, moving: [
      { node: 'fan', kind: 'spin', axis: 'y', by: 'revs', perMin: 900 },
      { node: 'fan', kind: 'rock', axis: 'y', by: 'draught', perMin: 30, swing: 5 },
    ] });
    assert.equal(twice.userData.moving.length, 1);
    assert.equal(twice.userData.moving[0].kind, 'spin');
    const missing = vehicle({ lengthM: 6, moving: [{ node: 'nope', kind: 'spin', axis: 'y', by: 'revs', perMin: 30 }] });
    assert.deepEqual(missing.userData.moving, []);
  } finally { console.warn = was; }
  assert.deepEqual(warns.map(w => w.replace(/^test: /, '')), [
    'moving parts left out: moving is not a list',
    'moving parts left out: fan: node "fan" is listed twice',
    'machine part nope left out: its node is not in the model',
  ]);
});

test('gauge parts that are not a list are left out with a warning, and the wheels still slide', () => {
  const warns = [], was = console.warn;
  console.warn = m => warns.push(m);
  try {
    const m = model(), axle = new THREE.Object3D();
    axle.name = 'wheelset_1';
    for (const side of ['l', 'r']) { const w = new THREE.Object3D(); w.name = `wheelset_1_${side}`; axle.add(w); }
    m.add(axle);
    const v = buildPackVehicle({ id: 'test', kind: 'train', train: { lengthM: 6, gaugesM: [1.435, 0.861], wheelsets: [{ node: 'wheelset_1', zM: 1, radiusM: 0.4 }], gaugeParts: { node: 'fan', side: 'l', zM: 2 } } }, m);
    assert.deepEqual(v.userData.sliders.map(p => p.node.name), ['wheelset_1_l', 'wheelset_1_r']);
  } finally { console.warn = was; }
  assert.deepEqual(warns, ['test: gauge parts left out: gaugeParts is not a list']);
});

test('a machine part naming the tip node is left out: the tip keeps it', () => {
  const warns = [], was = console.warn;
  console.warn = m => warns.push(m);
  try {
    const m = model();
    const pot = new THREE.Object3D(); pot.name = 'pot'; pot.position.y = 1; m.add(pot);
    const v = buildPackVehicle({ id: 'test', kind: 'train', train: {
      lengthM: 6, tip: { node: 'pot' },
      moving: [{ node: 'pot', kind: 'spin', axis: 'y', by: 'revs', perMin: 30 }],
    } }, m);
    assert.deepEqual(v.userData.moving, []);                    // the tip node is taken
    assert.ok(v.userData.tip?.node === pot, 'the tip loaded onto that node');
    const plain = vehicle({ lengthM: 6, moving: [{ node: 'fan', kind: 'spin', axis: 'y', by: 'revs', perMin: 30 }] });
    assert.equal(plain.userData.tip, undefined);                // no tip: nothing set
  } finally { console.warn = was; }
  assert.deepEqual(warns.map(w => w.replace(/^test: /, '')), ['moving parts left out: pot: node "pot" is already taken']);
});

test('a train on tyres, and one not', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const onTyres = new Train(track, [vehicle({ lengthM: 6, tyres: true })], []);
  assert.equal(onTyres.tyres, true);
  const onRails = new Train(track, [vehicle({ lengthM: 6 })], []);
  assert.equal(onRails.tyres, false);
});

test('a part about the vertical in a truck keeps the truck\'s yaw through a derailment', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const v = vehicle({ lengthM: 6, moving: [{ node: 'fan', kind: 'spin', axis: 'y', by: 'draught', perMin: 60 }],
                      trucks: [{ name: 'fan', restsOnZM: [2, -2], nodes: ['fan'] }] });
  const fan = v.userData.moving[0].node;
  const t = new Train(track, [v], []);
  // Onto a curve: the first R144 corner of the main line, about 1,079 m from the start.
  t.place(locate(track, 'start', 1100));
  t.auto = false; t.throttle = 0; t.speed = 0;
  t.update(0);
  for (let i = 0; i < 5; i++) t.update(1 / 60);
  assert.ok(Math.abs(fan.userData.truckYaw) > 0.05, `the truck has yaw ${fan.userData.truckYaw}`);
  assert.ok(Math.abs(fan.userData.turnY) > 0, 'the machine has turned the part');
  const yaw = fan.userData.truckYaw;
  near(fan.rotation.y, yaw + fan.userData.turnY);
  t.derail(1);
  for (let i = 0; i < 10; i++) t.update(1 / 60);
  assert.ok(Math.abs(fan.userData.turnY) > 0.01, 'the part kept turning through the wreck');
  assert.equal(fan.userData.truckYaw, yaw);                  // the truck froze where it was
  near(fan.rotation.y, yaw + fan.userData.turnY);            // the part's own motion, on top of it
});

// --- Task 4: the train feeds the machine, drops stored pull, and makes a plume and a gush ------

import { engineFor } from '../src/roster.js';
import { machineThrottle, MACHINE } from '../src/drive.js';

// A model with a named turning wheel in it, for the lead of the exhaust fixture.
const wheelModel = () => {
  const m = new THREE.Group();
  const w = new THREE.Object3D(); w.name = 'wheel'; w.position.y = 0.5; m.add(w);
  const b = new THREE.Object3D(); b.name = 'body'; b.position.y = 2; m.add(b);
  return m;
};
const coach = () => {
  const c = buildPackVehicle({ id: 'test-coach', kind: 'train', train: { lengthM: 22 } }, model());
  c.userData.weightT = 40;
  return c;
};
// A fresh Spindle train: a 24 m lead (with the given exhausts, if any) and four 22 m, 40 t coaches,
// the front at 'start', s = 60, under the player's hand with the regulator shut and no brake.
const turbine = (exhausts, leadModel = wheelModel()) => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const trains = [buildPackVehicle(
    { id: 'test', kind: 'train', train: { lengthM: 24, wheelsets: [{ node: 'wheel', radiusM: 0.5 }],
      ...(exhausts ? { exhausts } : {}) } }, leadModel), ...[0, 0, 0, 0].map(coach)];
  const t = new Train(track, trains, []);
  t.engine = engineFor('train-loco-turbine');
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = 0; t.brake = 0;
  t.update(0);
  assert.equal(t.trailT, 160);
  assert.ok(t.speed === 0, `initial speed ${t.speed}`);
  return t;
};

test('a manual run builds steam, and handing to auto drops it exactly', () => {
  const t = turbine();
  t.throttle = 1;
  for (let i = 0; i < 200; i++) t.update(0.05);
  assert.ok(t.speed > 1 && t.speed < 2, `speed after 10 s: ${t.speed.toFixed(2)} m/s`);
  assert.ok(t.machine.steam >= 0.96 && t.machine.steam <= 0.97, `steam after 10 s: ${t.machine.steam}`);
  // The handover of src/main.js:396 — throttle and brake to 0, then given to the auto-driver.
  t.auto = true; t.throttle = 0; t.brake = 0;
  t.update(0);
  assert.equal(t.machine.steam, 0);
});

test('a fresh run under auto builds steam, and taking it back drops it exactly', () => {
  const t = turbine();
  t.auto = true;
  for (let i = 0; i < 120; i++) t.update(0.05);       // 6 s: the auto-driver has it moving
  assert.ok(t.speed > 0.5, `speed after 6 s: ${t.speed.toFixed(2)} m/s`);
  assert.ok(t.machine.steam > 0.5, `steam after 6 s: ${t.machine.steam.toFixed(3)}`);
  // The handover of src/main.js:396 — back to manual, regulator shut and brake full on.
  t.auto = false; t.throttle = 0; t.brake = 1;
  t.update(0);
  assert.equal(t.machine.steam, 0);
});

test('stop under brake fully, stand, and reverse: the pinned speeds', () => {
  const t = turbine();
  t.throttle = 1;
  for (let i = 0; i < 200; i++) t.update(0.05);       // 10 s flat out
  t.throttle = 0; t.brake = 1;
  let stopped = -1;
  for (let i = 0; i < 400; i++) { t.update(0.05); if (t.speed === 0) { stopped = i; break; } }
  assert.ok(stopped >= 0, 'stopped within 400 updates of full brake');
  assert.equal(t.speed, 0);
  assert.ok(t.machine.steam > 0, `steam still positive: ${t.machine.steam}`);
  // A hot machine at rest, no change of hands or direction: it does not start.
  for (let i = 0; i < 20; i++) { t.update(0.05); assert.equal(t.speed, 0); }
  // Change only the reverser to −1: the stored pull drops, and it stays standing.
  t.dir = -1;
  t.update(0);
  assert.equal(t.machine.steam, 0);
  for (let i = 0; i < 100; i++) { t.update(0.05); assert.equal(t.speed, 0, `update ${i}`); }
  // Release the brake and open fully in reverse, from steam exactly 0.
  t.brake = 0; t.throttle = 1;
  for (let i = 0; i < 2400; i++) t.update(0.05);
  near(t.speed, -6.209, 0.01);
  for (let i = 0; i < 1800; i++) t.update(0.05);      // 4,200 updates in all
  near(t.speed, -8.222, 0.01);
  assert.ok(!t.derailed, 'never derailed');
});

// A smoke pool that records every emission as a plain copy.
const recorder = () => {
  const rec = [];
  return { rec, pool: { emit: (p, v, s0, s1, life, alpha, shade) =>
    rec.push({ p: { x: p.x, y: p.y, z: p.z }, v: { ...v }, s0, s1, life, alpha, shade }) } };
};
const outlets = t => ({ u: t.lead.userData, plume: t.lead.userData.exhausts.find(e => e.type === 'plume'),
  gush: t.lead.userData.exhausts.find(e => e.type === 'gush') });

test('plume: 50 grey emissions in 4 s standing, none from the gush outlet', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }, { type: 'gush', positionM: [0, 0.9, 2.5] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const was = t.lead.userData.model.localToWorld(new THREE.Vector3(0, 4, 3));
  for (let i = 0; i < 80; i++) t.update(0.05);       // 4 s standing
  assert.equal(rec.length, 50);                      // one every 0.08 s at draught 0.15
  const at = t.lead.userData.model.localToWorld(new THREE.Vector3(0, 4, 3));
  for (const r of rec) {
    near(r.p.x, was.x, 1e-6); near(r.p.y, was.y, 1e-6); near(r.p.z, was.z, 1e-6);   // from positionM, standing
    near(at.x, r.p.x, 1e-6);
    assert.equal(r.s0, 0.45);
    near(r.s1, 0.45 * (5 + 5 * 0.15), 1e-12);
    near(r.life, 2 + 1.5 * 0.15, 1e-12);
    near(r.alpha, 0.12 + 0.4 * 0.15, 1e-12);
    assert.equal(r.shade, 0.6);
    near(r.v.y, 2 + 5 * 0.15, 1e-12);
    assert.ok(Math.abs(r.v.x) <= 0.8 && Math.abs(r.v.z) <= 0.8, `jitter ${r.v.x}, ${r.v.z} within ±0.8`);
  }
});

test('plume: below draught 0.02 nothing, and wheel angle or speed do not change the count', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }, { type: 'gush', positionM: [0, 0.9, 2.5] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, plume } = outlets(t);
  const wheel = u.wheels[0];
  wheel.angle = 1.7;                                  // held fixed: no wheel beats must intrude
  t.machine.draught = 0.01;
  t._puff(u, plume, 0.05, 0);
  t._puff(u, plume, 0.4, 0);
  assert.equal(rec.length, 0);
  t.machine.draught = 0.15;                          // fixed
  for (let i = 0; i < 8; i++) t._puff(u, plume, 0.05, 0);   // 0.4 s: five emissions
  assert.equal(rec.length, 5);
  rec.length = 0; plume.idle = 0;
  t.speed = 3;
  for (let i = 0; i < 8; i++) t._puff(u, plume, 0.05, 0);
  assert.equal(rec.length, 5);
  for (const r of rec) assert.ok(Math.abs(r.v.y - (2 + 5 * 0.15)) < 1e-12);   // rise still pinned
});

test('gush: fourteen white emissions a second, thrown level to alternating sides', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }, { type: 'gush', positionM: [0, 0.9, 2.5] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, gush } = outlets(t);
  t.drains = 30;                                     // the yard of drain cocks still to run
  for (let i = 0; i < 20; i++) t._puff(u, gush, 0.05, 0);    // 1 s
  assert.equal(rec.length, 14);
  const at = t.lead.userData.model.localToWorld(new THREE.Vector3(0, 0.9, 2.5));
  const m = u.model;                                  // the model's own frame gives the side axis
  const a = m.localToWorld(new THREE.Vector3(-0.5, 0.9, 2.5)), b = m.localToWorld(new THREE.Vector3(0.5, 0.9, 2.5));
  const side = b.sub(a).normalize();
  let last = 0;
  for (const r of rec) {
    near(r.p.x, at.x, 1e-6); near(r.p.y, at.y, 1e-6); near(r.p.z, at.z, 1e-6);
    near(r.v.y, 0.3, 1e-12);                          // rising, but thrown level
    assert.equal(r.s0, 0.4); near(r.s1, 3.2, 1e-12); near(r.life, 1.8, 1e-12);
    near(r.alpha, 0.45, 1e-12); assert.equal(r.shade, 1);
    const along = r.v.x * side.x + r.v.z * side.z;    // signed speed along the side axis
    assert.ok(Math.abs(along) >= 2 && Math.abs(along) <= 4, `thrown at ${along.toFixed(2)} m/s`);
    assert.equal(Math.sign(along), -last || -1);      // alternates
    last = Math.sign(along);
  }
  // The same second at other frame rates: the count is within one.
  for (const dt of [1 / 60, 0.05, 0.1]) {
    rec.length = 0; gush.idle = 0; gush.side = undefined;
    for (let s = 0; s < Math.round(1 / dt); s++) t._puff(u, gush, dt, 0);
    assert.ok(Math.abs(rec.length - 14) <= 1, `${rec.length} at dt ${dt}`);
  }
});

test('the drain counter: opens over 12 s stood, and the first distance comes off the 30 m', () => {
  const t = turbine([{ type: 'gush', positionM: [0, 0.9, 2.5] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, gush } = outlets(t);
  assert.ok(t.stood === 20 && t.drains === 0, `fresh: stood ${t.stood}, drains ${t.drains}`);
  // Below 0.2 m/s the stand goes on; the gush has not opened, so nothing is emitted.
  t.update(0.05);
  near(t.stood, 20.05, 1e-9);
  assert.equal(t.drains, 0);
  assert.equal(rec.length, 0);
  // At exactly 0.2 m/s, either way round, the stand is crossed: a zero-time update at the boundary.
  t.stood = 5; t.speed = 0.2;
  t.update(0);
  assert.equal(t.stood, 0); assert.equal(t.drains, 0);
  t.stood = 5; t.speed = -0.2; t.drains = 3;
  t.update(0);
  assert.equal(t.stood, 0); assert.equal(t.drains, 3);          // kept, not thrown away
  // Exactly 12 s stood: not opened. Just over: opened.
  t.stood = 12; t.speed = 4; t.drains = 0;
  t.update(0);
  assert.equal(t.stood, 0); assert.equal(t.drains, 0);
  t.stood = 12.05; t.speed = 4;
  t.update(0.05);
  assert.ok(t.drains > 29.5 && t.drains < 30, `drains after opening: ${t.drains}`);
  // A brief stop inside the 30 m keeps the counter and the gush.
  t.speed = 0;
  rec.length = 0; gush.idle = 0;
  const before = t.drains;
  for (let i = 0; i < 20; i++) t.update(0.05);                  // 1 s stopped
  assert.equal(t.drains, before);                               // no distance run off
  near(t.stood, 1, 1e-9);
  assert.equal(rec.length, 14);                                 // the gush went on through the stop
  // Moving again, less than 12 s stood: the distance keeps coming off, and then it runs out.
  t.speed = 2;
  t.update(0.05);
  assert.ok(t.drains < before, `drains fell to ${t.drains}`);
  t.drains = 0;
  rec.length = 0;
  t._puff(u, gush, 1, 0);
  assert.equal(rec.length, 0);                                  // run out: no gush
  t.drains = 30;
  t.derail(1);
  assert.ok(t.derailed);
  t._puff(u, gush, 1, 0);
  assert.equal(rec.length, 0);                                  // derailed: no gush
});

test('plume: long frames carry their fraction, 50 in 4 s at 0.25 s and at 0.1 s', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, plume } = outlets(t);
  t.machine.draught = 0.15;                         // steady
  // 4 s of 0.25 s frames: 3.125 a frame, the fraction carried, exactly 50 (4 / 0.08).
  const perFrame = [];
  for (let i = 0; i < 16; i++) {
    const n = rec.length;
    t._puff(u, plume, 0.25, 0);
    perFrame.push(rec.length - n);
  }
  assert.equal(rec.length, 50);
  for (const n of perFrame) assert.ok(n === 3 || n === 4, `a 0.25 s frame emitted ${n}`);
  // The same total with 0.1 s frames.
  rec.length = 0; plume.idle = 0;
  for (let i = 0; i < 40; i++) t._puff(u, plume, 0.1, 0);
  assert.equal(rec.length, 50);
});

test('plume: a moving train with a wheel at many angles emits the same count', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, plume } = outlets(t);
  t.machine.draught = 0.15;                         // steady
  t.speed = 3;                                      // moving
  const wheel = u.wheels[0];
  // 4 s at 0.1 s with the wheel still: 50 puffs.
  rec.length = 0; plume.idle = 0; wheel.angle = 0;
  for (let i = 0; i < 40; i++) t._puff(u, plume, 0.1, 0);
  assert.equal(rec.length, 50);
  // The same 4 s with the wheel at a different angle every frame: still 50 puffs.
  rec.length = 0; plume.idle = 0;
  for (let i = 0; i < 40; i++) {
    wheel.angle = i * 0.7 % (2 * Math.PI);
    t._puff(u, plume, 0.1, 0);
  }
  assert.equal(rec.length, 50);
});

test('plume: the puffs carry a quarter of the train\'s forward velocity', () => {
  const t = turbine([{ type: 'plume', positionM: [0, 4, 3] }]);
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, plume } = outlets(t);
  t.machine.draught = 0.15;
  t.speed = 8;
  const meanFor = (label, s) => {
    if (s !== undefined) {
      t.place(locate(t.track, 'start', s));
      t.speed = 8; t.auto = false; t.throttle = 0; t.brake = 0;
      t.update(0);
      t.machine.draught = 0.15;
    }
    const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(t.lead.quaternion).normalize();
    rec.length = 0; plume.idle = 0;
    for (let i = 0; i < 800; i++) t._puff(u, plume, 0.4, 0);        // 4,000 puffs
    assert.equal(rec.length, 4000);
    let mx = 0, mz = 0;
    for (const r of rec) { mx += r.v.x; mz += r.v.z; }
    mx /= rec.length; mz /= rec.length;
    near(mx, fwd.x * 0.25 * 8, 0.15);
    near(mz, fwd.z * 0.25 * 8, 0.15);
  };
  meanFor('first heading');
  meanFor('second heading', 1700);
});

test('gush: thrown across the vehicle whichever way it faces, at the production turn', () => {
  const turned = () => { const m = wheelModel(); m.rotation.y = Math.PI / 2; return m; };
  const t = turbine([{ type: 'gush', positionM: [0, 0.9, 2.5] }], turned());
  const { rec, pool } = recorder();
  t.smoke = pool;
  const { u, gush } = outlets(t);
  const check = label => {
    const fwd = new THREE.Vector3(1, 0, 0).applyQuaternion(t.lead.quaternion).normalize();
    rec.length = 0; gush.idle = 0; gush.side = undefined; t.drains = 30;
    for (let i = 0; i < 20; i++) t._puff(u, gush, 0.05, 0);        // 1 s: 14 puffs
    assert.equal(rec.length, 14);
    const a = u.model.localToWorld(new THREE.Vector3(-0.5, 0.9, 2.5));
    const b = u.model.localToWorld(new THREE.Vector3(0.5, 0.9, 2.5));
    const side = b.sub(a).normalize();
    for (const r of rec) {
      const h = new THREE.Vector3(r.v.x, 0, r.v.z);
      near(h.dot(fwd), 0, 1e-9);
      const speed = h.length();
      assert.ok(speed >= 2 && speed <= 4, `${label}: thrown at ${speed.toFixed(2)} m/s`);
      near(Math.abs(h.normalize().dot(side)), 1, 1e-9);
    }
  };
  check('first heading');
  const fwd1 = new THREE.Vector3(1, 0, 0).applyQuaternion(t.lead.quaternion).normalize();
  t.place(locate(t.track, 'start', 1700));
  t.speed = 0; t.auto = false; t.throttle = 0; t.brake = 0;
  t.update(0);
  const fwd2 = new THREE.Vector3(1, 0, 0).applyQuaternion(t.lead.quaternion).normalize();
  assert.ok(Math.abs(fwd1.dot(fwd2)) < 0.9, `second heading is not a second heading: ${fwd2.x}, ${fwd2.z}`);
  check('second heading');
});

test('a handover with time passing drops stored pull before the machine steps', () => {
  // Build steam under the player's hand, then shut the regulator and hand it to auto.
  const t = turbine();
  t.throttle = 1;
  for (let i = 0; i < 200; i++) t.update(0.05);
  assert.ok(t.machine.steam > 0.95, `steam before handover: ${t.machine.steam}`);
  const speedBefore = t.speed;
  t.throttle = 0; t.brake = 0; t.auto = true;
  t.update(0.05);
  // Dropped to the shut regulator first, then stepped once toward the auto-driver's share:
  // from 0, only one frame's worth of that target, not the old steam half decayed.
  const target = machineThrottle(t.engine, { auto: true, throttle: 0, speed: speedBefore, brake: 0, derailed: false });
  const expected = target * (1 - Math.exp(-0.05 / MACHINE.steamS));
  assert.ok(expected > 0);
  assert.ok(t.machine.steam > 0 && t.machine.steam < 0.01, `steam after handover: ${t.machine.steam}`);
  near(t.machine.steam, expected, 1e-12);
  // And changing the reverser with the regulator shut drops it at once, with time passing too.
  const u = turbine();
  u.throttle = 1;
  for (let i = 0; i < 200; i++) u.update(0.05);
  assert.ok(u.machine.steam > 0.95);
  u.throttle = 0; u.dir = -1;
  u.update(0.05);
  assert.equal(u.machine.steam, 0);
});

test('the first frame drops nothing: a machine stored before it is kept as it was', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const t = new Train(track, [buildPackVehicle(
    { id: 'test', kind: 'train', train: { lengthM: 24 } }, model()), ...[0, 0, 0, 0].map(coach)], []);
  t.engine = engineFor('train-loco-turbine');
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = t.brake = 0;
  t.machine = { revs: 0.3, steam: 0.5, draught: 0.2 };           // steam already at the blades
  t.update(0);                                                   // its very first frame
  near(t.machine.steam, 0.5, 1e-12);
  near(t.machine.revs, 0.3, 1e-12);
  near(t.machine.draught, 0.2, 1e-12);
});

test('a new Spindle with the regulator already open starts with no steam and builds it over three seconds', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const t = new Train(track, [buildPackVehicle(
    { id: 'test', kind: 'train', train: { lengthM: 24 } }, model()), ...[0, 0, 0, 0].map(coach)], []);
  t.engine = engineFor('train-loco-turbine');
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = 1; t.brake = 0;
  t.update(1 / 60);                                              // its very first frame
  assert.ok(t.machine.steam < 0.01, `steam after the first frame: ${t.machine.steam}`);
  for (let i = 1; i < 60; i++) t.update(1 / 60);                 // one second in all
  near(t.machine.steam, 0.2835, 0.02);
});

// --- Task 5: a jackshaft, a wheelset that carries no rail wheels ------------------------------------

// A model with a rail wheel, a jackshaft ahead of it at the same height as the wheel axles, and
// one coupling rod reaching from the shaft's crank pins to the wheels', as a pack's model would be.
const shaftModel = () => {
  const m = new THREE.Group();
  const wheel = new THREE.Object3D(); wheel.name = 'wheel'; wheel.position.set(1.3, 0.99, 1.5); m.add(wheel);
  const shaft = new THREE.Object3D(); shaft.name = 'jackshaft'; shaft.position.set(1.3, 0.99, 3.2); m.add(shaft);
  const rod = new THREE.Object3D(); rod.name = 'rod_coupling'; rod.position.set(1.3, 0.66, 2.35); m.add(rod);
  return m;
};

test('a jackshaft turns with the wheels it is coupled to, and carries its coupling rod', () => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const v = buildPackVehicle({ id: 'test', kind: 'train', train: {
    lengthM: 6,
    wheelsets: [
      { node: 'wheel', zM: 1.5, radiusM: 0.99 },
      { node: 'jackshaft', zM: 3.2, radiusM: 0.99, jackshaft: true, axleYM: 0.99 },
    ],
    rods: [{ type: 'coupling', node: 'rod_coupling', wheelset: 'jackshaft',
             crankRadiusM: 0.33, phaseRad: 0.4 }],
  } }, shaftModel());
  assert.equal(v.userData.wheels.length, 2);            // the shaft is spun like a wheelset
  const t = new Train(track, [v], []);
  t.engine = engineFor('train-loco-turbine');
  t.place(locate(track, 'start'));
  const s0 = t.s, rest = v.userData.rods[0].rest;
  let steps = 0;
  for (let i = 0; i < 4000 && t.s - s0 < 3; i++, steps++) t.update(0.05);   // 3 m, drag and all
  const travelled = t.s - s0;
  assert.ok(travelled >= 3, `travelled only ${travelled.toFixed(2)} m`);
  assert.ok(steps > 1, `moved in ${steps} update(s)`);
  const [wheel, shaft] = v.userData.wheels.map(w => w.node);
  const radiusM = 0.99;
  near(wheel.rotation.x, travelled / radiusM, 1e-9);   // rotation.x = distance / radiusM
  near(shaft.rotation.x, travelled / radiusM, 1e-9);
  near(shaft.rotation.x, wheel.rotation.x, 1e-12);     // the shaft turns exactly as the wheels do
  assert.ok(wheel.rotation.x > 3, `turned only ${wheel.rotation.x.toFixed(3)} rad`);
  const R = 0.33, p0 = 0.4, a = wheel.rotation.x + p0;
  near(v.userData.rods[0].node.position.z, rest.z + R * (Math.cos(a) - Math.cos(p0)));
  near(v.userData.rods[0].node.position.y, rest.y - R * (Math.sin(a) - Math.sin(p0)));
});

// --- Task 4: machine-lit materials and night halos ------------------------------------------------

const glowStd = (name = 'Paint and masonry', emissive = 0x000000, emissiveIntensity = 0) =>
  new THREE.MeshStandardMaterial({ name, color: 0xffffff, emissive, emissiveIntensity });
const glowBox = (material, centre = [0, 0, 0], size = [0.4, 0.4, 0.2]) => {
  const geo = new THREE.BoxGeometry(...size);
  geo.translate(...centre);
  return new THREE.Mesh(geo, material);
};
// A source model whose meshes share materials: a multi-material port (two meshes under one root
// group), fins and an unlisted body all sharing one material, plus ordinary Glass and Lamp glass.
const glowRoot = () => {
  const shared = glowStd('Paint and masonry');
  const second = glowStd('Bright metal');
  const glass = glowStd('Glass');
  const lamp = glowStd('Lamp glass', 0x42261a, 1);
  const scene = new THREE.Group();
  const group = (name, ...meshes) => {
    const g = new THREE.Group(); g.name = name;
    for (const m of meshes) g.add(m);
    scene.add(g);
    return g;
  };
  const body = glowBox(shared, [0, 1, 0]);
  const portA = glowBox(shared, [0.2, 0.1, -0.3]);
  portA.material = [shared, second];
  portA.position.set(0.5, 0.5, 0.5);
  const portB = glowBox(shared, [-0.15, 0.25, 0.4]);
  portB.position.set(-0.5, 0.5, 0.5);
  const fins = glowBox(shared, [0, 0, 0]);
  const cab = glowBox(glass, [0, 0, 0]);
  const headlamp = glowBox(lamp, [0, 0, 0]);
  group('body', body);
  const port = group('port', portA, portB);
  group('fins', fins);
  group('cab', cab);
  group('lamp', headlamp);
  return { scene, shared, second, glass, lamp, body, portA, portB, port, fins, cab, headlamp };
};
const atomicSpec = { drive: 'atomic', powerKW: 3000, effortKN: 400, weightT: 326.5, topKmh: 150 };
const glowTrain = (v) => {
  const track = buildTrack(DEFAULT_LAYOUT);
  const t = new Train(track, [v], []);
  t.engine = atomicSpec;
  t.place(locate(track, 'start'));
  t.s = 60; t.auto = false; t.throttle = 0; t.brake = 1;
  t.update(0);
  return t;
};
const matsOfGlow = g => [...new Set(g.meshes.flatMap(m => [].concat(m.material)))];
const spritesIn = root => {
  const out = [];
  root.traverse(o => { if (o.isSprite) out.push(o); });
  return out;
};
const haloReceiver = dark => Object.assign(nightSky(), {
  dark,
  fireLook: new THREE.SpriteMaterial({ map: new THREE.Texture(), color: 0xff7a28,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, fog: false, toneMapped: false, opacity: 0.37 }),
  fires: [], lamps: [],
});
const haloVehicle = (glows = [
  { node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9 },
  { node: 'fins', by: 'pile', colour: '#902411', above: 0.6 },
]) => buildPackVehicle({ id: 'halo-test', kind: 'train', train: { lengthM: 6, glows } }, glowRoot().scene);

test('glows: materials are cloned per target and vehicle, leaving originals, neighbours and unlisted meshes alone', () => {
  const src = glowRoot();
  const meta = { id: 'glow-test', kind: 'train', train: { lengthM: 6, glows: [
    { node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9 },
    { node: 'fins', by: 'pile', colour: '#902411', above: 0.6 },
  ] } };
  const vA = buildPackVehicle(meta, src.scene.clone(true));
  const vB = buildPackVehicle(meta, src.scene.clone(true));
  assert.equal(vA.userData.glows.length, 2);
  assert.equal(vB.userData.glows.length, 2);
  const portA = vA.userData.glows.find(g => g.node === 'port');
  const finsA = vA.userData.glows.find(g => g.node === 'fins');
  const portB = vB.userData.glows.find(g => g.node === 'port');
  const finsB = vB.userData.glows.find(g => g.node === 'fins');
  assert.equal(portA.meshes.length, 2);
  assert.ok(Array.isArray(portA.meshes[0].material));    // the multi-material port mesh
  assert.equal(portA.meshes[0].material.length, 2);
  const matsA = [...matsOfGlow(portA), ...matsOfGlow(finsA)];
  const matsB = [...matsOfGlow(portB), ...matsOfGlow(finsB)];
  for (const m of [...matsA, ...matsB]) {
    assert.equal(m.name, '');
    assert.notEqual(m, src.shared);
    assert.notEqual(m, src.second);
    assert.notEqual(m, src.glass);
    assert.notEqual(m, src.lamp);
  }
  // Per target and per vehicle: no clone is shared between port and fins or between the vehicles.
  assert.equal(new Set(matsA).size, matsA.length);
  assert.equal(new Set(matsB).size, matsB.length);
  for (const m of matsA) assert.ok(!matsB.includes(m));
  for (const m of matsOfGlow(portA)) assert.equal(m.emissive.getHex(), 0x62e4ce);
  for (const m of matsOfGlow(finsA)) assert.equal(m.emissive.getHex(), 0x902411);
  // Originals and unlisted meshes unchanged.
  assert.equal(src.shared.name, 'Paint and masonry');
  assert.equal(src.shared.emissive.getHex(), 0x000000);
  assert.equal(src.shared.emissiveIntensity, 0);
  assert.equal(src.second.name, 'Bright metal');
  assert.equal(src.glass.name, 'Glass');
  assert.equal(src.lamp.name, 'Lamp glass');
  assert.equal(vA.userData.model.getObjectByName('body').children[0].material, src.shared);
  assert.equal(vA.userData.model.getObjectByName('cab').children[0].material, src.glass);
  assert.equal(vA.userData.model.getObjectByName('lamp').children[0].material, src.lamp);
  // Real trains at different pile levels: neighbours and originals never move.
  const tA = glowTrain(vA), tB = glowTrain(vB);
  tB.machine.pile = 1; tB.update(0);
  for (const m of matsA) near(m.emissiveIntensity, 0, 1e-12);
  assert.equal(src.shared.emissiveIntensity, 0);
  for (const m of matsOfGlow(portB)) near(m.emissiveIntensity, 1, 1e-12);
  for (const m of matsOfGlow(finsB)) near(m.emissiveIntensity, 1, 1e-12);
  const beforeB = matsB.map(m => m.emissiveIntensity);
  tA.machine.pile = 0.5; tA.update(0);
  for (const m of matsOfGlow(portA)) near(m.emissiveIntensity, 0.5, 1e-12);
  for (const m of matsOfGlow(finsA)) near(m.emissiveIntensity, 0, 1e-12);
  assert.deepEqual(matsB.map(m => m.emissiveIntensity), beforeB);
});

test('glows: pile ramps, the above threshold, cooling, throttle and an absent state', () => {
  const v = haloVehicle();
  const t = glowTrain(v);
  const port = v.userData.glows.find(g => g.node === 'port');
  const fins = v.userData.glows.find(g => g.node === 'fins');
  const portMats = matsOfGlow(port), finMats = matsOfGlow(fins);
  const check = (g, mats, pile, expected) => {
    t.machine.pile = pile; t.update(0);
    near(g.level, expected, 1e-12);
    for (const m of mats) near(m.emissiveIntensity, expected, 1e-12);
  };
  // Port: 0, half, full, and back to dark on cooling.
  check(port, portMats, 0, 0);
  check(port, portMats, 0.5, 0.5);
  check(port, portMats, 1, 1);
  check(port, portMats, 0, 0);
  // Fins above 0.6: dark at 0.6, half at 0.8, full at 1.
  check(fins, finMats, 0.6, 0);
  check(fins, finMats, 0.8, 0.5);
  check(fins, finMats, 1, 1);
  check(fins, finMats, 0.6, 0);
  check(fins, finMats, 0, 0);
  for (const m of portMats) assert.equal(m.emissive.getHex(), 0x62e4ce);
  for (const m of finMats) assert.equal(m.emissive.getHex(), 0x902411);
  // Real advances with time passing keep the ramp matched to the machine's pile.
  t.throttle = 1; t.brake = 0;
  for (let i = 0; i < 4; i++) {
    t.update(0.05);
    const wantPort = Math.max(0, Math.min(1, t.machine.pile));
    const wantFins = Math.max(0, Math.min(1, (t.machine.pile - 0.6) / 0.4));
    near(port.level, wantPort, 1e-12);
    near(fins.level, wantFins, 1e-12);
    for (const m of portMats) near(m.emissiveIntensity, wantPort, 1e-12);
    for (const m of finMats) near(m.emissiveIntensity, wantFins, 1e-12);
  }
  // Throttle is the regulator itself; a state absent from the machine is dark.
  const src2 = glowRoot();
  const v2 = buildPackVehicle({ id: 'glow-throttle', kind: 'train', train: { lengthM: 6, glows: [
    { node: 'port', by: 'throttle', colour: '#62e4ce' },
    { node: 'fins', by: 'steam', colour: '#902411' },
  ] } }, src2.scene);
  const t2 = glowTrain(v2);
  const gThrottle = v2.userData.glows.find(g => g.node === 'port');
  const gAbsent = v2.userData.glows.find(g => g.node === 'fins');
  t2.throttle = 0.5; t2.update(0);
  near(gThrottle.level, 0.5, 1e-12);
  for (const m of matsOfGlow(gThrottle)) near(m.emissiveIntensity, 0.5, 1e-12);
  near(gAbsent.level, 0, 1e-12);
  for (const m of matsOfGlow(gAbsent)) near(m.emissiveIntensity, 0, 1e-12);
});

test('glows: Sky.collect leaves glow clones alone and still collects cab Glass and Lamp glass', () => {
  const molten = glowStd('Molten', 0xff7a28, 1);
  const glass = glowStd('Glass');
  const lamp = glowStd('Lamp glass', 0x42261a, 1);
  const scene = new THREE.Group();
  const add = (name, mesh) => { const g = new THREE.Group(); g.name = name; g.add(mesh); scene.add(g); return g; };
  add('hot', glowBox(molten));
  add('cab', glowBox(glass));
  add('lamp', glowBox(lamp));
  const v = buildPackVehicle({ id: 'collect-test', kind: 'train', train: { lengthM: 6, glows: [
    { node: 'hot', by: 'pile', colour: '#62e4ce' },
  ] } }, scene);
  const t = glowTrain(v);
  const recv = { glowing: [], fires: [], fresh: false, _fire(o) { throw new Error('Sky fired glow-only Molten ' + o.name); } };
  Sky.prototype.collect.call(recv, v.userData.model);
  const collected = recv.glowing.map(g => g.material);
  assert.equal(recv.glowing.length, 2);
  assert.ok(collected.includes(glass));
  assert.ok(collected.includes(lamp));
  assert.equal(glass.emissive.getHex(), 0xffc070);
  assert.equal(lamp.emissive.getHex(), 0x42261a);
  const hotMat = v.userData.model.getObjectByName('hot').children[0].material;
  assert.equal(hotMat.name, '');
  assert.ok(!collected.includes(hotMat));
  t.machine.pile = 1; t.update(0);
  near(hotMat.emissiveIntensity, 1, 1e-12);
  Sky.prototype.collect.call(recv, v.userData.model);
  assert.equal(recv.glowing.length, 2);
  assert.ok(!recv.glowing.some(g => g.material === hotMat));
  assert.equal(recv.fires.length, 0);
});

test('glows: a faulty entry warns and leaves a valid sibling working', () => {
  const warns = [], was = console.warn;
  console.warn = m => warns.push(m);
  let v;
  try {
    const src = glowRoot();
    v = buildPackVehicle({ id: 'warn-test', kind: 'train', train: { lengthM: 6, glows: [
      { node: 'port', by: 'pile', colour: '#62e4ce' },
      { node: 'ghost', by: 'pile', colour: '#62e4ce' },
      { node: 'port', by: 'pile', colour: '#902411' },
      null,
    ] } }, src.scene);
    assert.equal(v.userData.glows.length, 1);
    assert.equal(v.userData.glows[0].node, 'port');
    const bad = buildPackVehicle({ id: 'warn-test2', kind: 'train', train: { lengthM: 6, glows: 'nope' } }, glowRoot().scene);
    assert.equal(bad.userData.glows, undefined);
  } finally { console.warn = was; }
  assert.ok(warns.some(w => /ghost/.test(w)), warns.join('\n'));
  assert.ok(warns.some(w => /port/.test(w) && /twice/.test(w)), warns.join('\n'));
  assert.ok(warns.some(w => /#3/.test(w)), warns.join('\n'));
  assert.ok(warns.some(w => /not a list/.test(w)), warns.join('\n'));
  const t = glowTrain(v);
  t.machine.pile = 1; t.update(0);
  for (const m of matsOfGlow(v.userData.glows[0])) near(m.emissiveIntensity, 1, 1e-12);
});

test('glows: a halo adds one sprite per mesh, at its centre, twice the radius, teal, from the fire map', () => {
  const v = haloVehicle();
  const t = glowTrain(v);
  t.machine.pile = 1; t.update(0);
  const recv = haloReceiver(1);
  const call = () => Sky.prototype.trainLamps.call(recv, [t]);
  call();
  const model = v.userData.model;
  const portGlow = v.userData.glows.find(g => g.node === 'port');
  assert.equal(portGlow.meshes.length, 2);
  const all = spritesIn(model);
  assert.equal(all.length, 2);                     // one per port mesh; no others
  const portSprites = portGlow.meshes.map(mesh => spritesIn(mesh));
  for (let i = 0; i < 2; i++) {
    const mesh = portGlow.meshes[i], ss = portSprites[i];
    assert.equal(ss.length, 1);
    const s = ss[0];
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    const c = mesh.geometry.boundingSphere.center;
    near(s.position.x, c.x, 1e-9); near(s.position.y, c.y, 1e-9); near(s.position.z, c.z, 1e-9);
    near(s.scale.x, 1.8, 1e-9); near(s.scale.y, 1.8, 1e-9);
    assert.equal(s.scale.z, 1);
    assert.equal(s.material.color.getHex(), 0x62e4ce);
    assert.equal(s.material.map, recv.fireLook.map);
    assert.equal(s.material.blending, THREE.AdditiveBlending);
    assert.equal(s.material.depthWrite, false);
    assert.equal(s.material.depthTest, true);
    assert.notEqual(s.material, recv.fireLook);
    assert.equal(s.raycast(), undefined);
  }
  assert.equal(portSprites[0][0].material, portSprites[1][0].material);  // once per vehicle entry
  // No sprite on a hot unmarked mesh or a glow without a halo.
  for (const name of ['fins', 'body', 'cab', 'lamp']) {
    assert.equal(spritesIn(model.getObjectByName(name)).length, 0, name);
  }
  call(); call(); call();
  assert.equal(spritesIn(model).length, 2);
  assert.equal(spritesIn(portGlow.meshes[0])[0], portSprites[0][0]);
  assert.equal(portGlow.meshes[0].children.filter(o => o.isSprite).length, 1);
  assert.equal(recv.fireLook.opacity, 0.37);
  assert.equal(recv.fireLook.color.getHex(), 0xff7a28);
  assert.equal(recv.fires.length, 0);
});

test('glows: halo opacity follows level times darkness before the daylight early return', () => {
  const v = haloVehicle([
    { node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9 },
    { node: 'fins', by: 'pile', colour: '#902411', above: 0.6, halo: 0.9 },
  ]);
  const coldV = haloVehicle();
  const t = glowTrain(v), cold = glowTrain(coldV);
  const recv = haloReceiver(1);
  const call = () => Sky.prototype.trainLamps.call(recv, [t, cold]);
  const port = v.userData.glows.find(g => g.node === 'port');
  const fins = v.userData.glows.find(g => g.node === 'fins');
  const portSprite = () => spritesIn(port.meshes[0])[0];
  const coldSprite = () => spritesIn(coldV.userData.glows.find(g => g.node === 'port').meshes[0])[0];
  const setPile = p => { t.machine.pile = p; t.update(0); call(); };
  setPile(0);
  near(portSprite().material.opacity, 0, 1e-12);
  assert.equal(portSprite().visible, false);
  setPile(0.5);
  near(portSprite().material.opacity, 0.5, 1e-12);
  assert.equal(portSprite().visible, true);
  near(coldSprite().material.opacity, 0, 1e-12);
  setPile(1);
  near(portSprite().material.opacity, 1, 1e-12);
  near(coldSprite().material.opacity, 0, 1e-12);
  assert.notEqual(portSprite().material, coldSprite().material);
  setPile(0);
  near(portSprite().material.opacity, 0, 1e-12);
  assert.equal(portSprite().visible, false);
  // The above-0.6 halo at pile 0.8 is half strength in full dark.
  setPile(0.8);
  const finSprite = spritesIn(fins.meshes[0])[0];
  near(fins.level, 0.5, 1e-12);
  near(finSprite.material.opacity, 0.5, 1e-12);
  near(matsOfGlow(fins)[0].emissiveIntensity, 0.5, 1e-12);
  // Full pile: dark 1 -> 0.4 -> noon 0, while the face emission stays 1.
  setPile(1);
  near(portSprite().material.opacity, 1, 1e-12);
  recv.dark = 0.4; call();
  near(portSprite().material.opacity, 0.4, 1e-12);
  near(finSprite.material.opacity, 0.4, 1e-12);
  recv.dark = 0; call();
  near(portSprite().material.opacity, 0, 1e-12);
  assert.equal(portSprite().visible, false);
  near(finSprite.material.opacity, 0, 1e-12);
  assert.equal(finSprite.visible, false);
  near(port.level, 1, 1e-12);
  for (const m of matsOfGlow(port)) near(m.emissiveIntensity, 1, 1e-12);
  for (const m of matsOfGlow(fins)) near(m.emissiveIntensity, 1, 1e-12);
});

test('glows: halos stay with the full model, vanish when hidden or removed, and never touch Sky fires or lamps', () => {
  const vA = haloVehicle(), vB = haloVehicle();
  const tA = glowTrain(vA), tB = glowTrain(vB);
  const scene = new THREE.Group();
  scene.add(tA.group, tB.group);
  tA.machine.pile = 1; tA.update(0);
  tB.machine.pile = 1; tB.update(0);
  const recv = haloReceiver(1);
  Sky.prototype.trainLamps.call(recv, [tA, tB]);
  const spritesB = spritesIn(vB.userData.model);
  assert.equal(spritesB.length, 2);
  const visible = s => {
    for (let o = s; o; o = o.parent) if (!o.visible) return false;
    return true;
  };
  vB.userData.model.visible = false;
  Sky.prototype.trainLamps.call(recv, [tA, tB]);
  for (const s of spritesB) assert.equal(visible(s), false);
  // Remove the second vehicle from the scene and call with the remaining train only.
  tB.group.remove(vB);
  Sky.prototype.trainLamps.call(recv, [tA]);
  const endLamp = s => s.parent === vA;
  const sceneHaloSprites = spritesIn(scene).filter(s => !endLamp(s));
  const inA = new Set(spritesIn(vA.userData.model));
  assert.equal(sceneHaloSprites.length, 2);
  for (const s of sceneHaloSprites) assert.ok(inA.has(s), 'a detached sprite is still in the scene');
  const inB = new Set(spritesB);
  assert.ok(sceneHaloSprites.every(s => !inB.has(s)));
  assert.equal(scene.children.filter(o => o.isSprite).length, 0);
  assert.deepEqual(recv.fires, []);
  assert.deepEqual(recv.lamps, []);
  assert.equal(recv.fireLook.opacity, 0.37);
  assert.equal(recv.fireLook.color.getHex(), 0xff7a28);
  for (const s of spritesIn(vA.userData.model)) assert.notEqual(s.material, recv.fireLook);
});

// --- Task 4 fix round: stand-ins, manifest fields, halos off the list, disposal -------------------

const standGeometry = () => {
  const g = new THREE.PlaneGeometry(4, 4, 40, 40);
  g.deleteAttribute('uv');
  const n = g.attributes.position.count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.5), 3));
  return g;
};
const moltenStd = () => new THREE.MeshStandardMaterial({ name: 'Molten', color: 0xffffff, emissive: 0xff7a28, emissiveIntensity: 1 });
const collectReceiver = tex => ({
  glowing: [], fires: [], lamps: [new THREE.PointLight()], dark: 1, t: 0, pickT: 0,
  fireLook: new THREE.SpriteMaterial({ map: tex, color: 0xff7a28, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, opacity: 0 }),
  _fire: Sky.prototype._fire, _lamps: Sky.prototype._lamps,
});

test('glows: a stand-in keeps a glow target dark and unregistered while an unlisted Molten mesh still fires', () => {
  const meta = { id: 'standin-glow', kind: 'train', train: { lengthM: 6, glows: [
    { node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9 },
  ] } };
  const tex = new THREE.Texture();
  const makePair = () => {
    const molten = moltenStd(), scene = new THREE.Group();
    const add = (name, x) => {
      const g = new THREE.Group(); g.name = name;
      const mesh = new THREE.Mesh(standGeometry(), molten); mesh.position.x = x;
      g.add(mesh); scene.add(g);
      return mesh;
    };
    return { molten, scene, portMesh: add('port', 0), otherMesh: add('other', 2) };
  };
  for (const pile of [0, 1]) {
    const { molten, scene } = makePair();
    const far = standIn(scene, meta);
    assert.ok(Array.isArray(far) && far.length === 2, 'stand-in built with two material groups');
    const glowFarMat = far.find(f => f.material.name === '');
    const unlistedFarMat = far.find(f => f.material === molten);
    assert.ok(glowFarMat && unlistedFarMat, 'glow target cloned, unlisted Molten kept');
    assert.notEqual(glowFarMat.material, molten);
    assert.equal(glowFarMat.material.emissive.getHex(), 0x62e4ce);
    assert.equal(glowFarMat.material.emissiveIntensity, 0, 'stand-in target stays dark');
    assert.equal(molten.name, 'Molten');
    assert.equal(molten.emissiveIntensity, 1, 'the shared original is untouched');
    const v = buildPackVehicle(meta, scene.clone(true), far);
    const t = glowTrain(v);
    t.machine.pile = pile; t.update(0);
    const farMeshes = [];
    v.userData.far.traverse(o => { if (o.isMesh) farMeshes.push(o); });
    const glowFar = farMeshes.find(m => m.material.name === '');
    const unlistedFar = farMeshes.find(m => m.material.name === 'Molten');
    assert.ok(glowFar && unlistedFar);
    assert.equal(glowFar.material.emissiveIntensity, 0, `pile ${pile}: far target stays dark`);
    const recv = collectReceiver(tex);
    Sky.prototype.collect.call(recv, v.userData.far);
    assert.equal(recv.fires.length, 1, `pile ${pile}: only the unlisted Molten mesh fires`);
    assert.equal(recv.fires[0].parent, unlistedFar);
    assert.equal(glowFar.children.filter(o => o.isSprite).length, 0, 'no fire sprite on the glow target');
    Sky.prototype._lamps.call(recv, 0.1, { position: new THREE.Vector3(2, 0, 0) });
    assert.ok(recv.lit.every(x => x.fire === unlistedFar), 'the lamp list never scores the glow target');
    // No halo on the stand-in and its clones stay dark when the full model is hot; the only
    // sprite in the stand-in is the legitimate fire glow on the unlisted Molten mesh.
    const hrecv = haloReceiver(1);
    Sky.prototype.trainLamps.call(hrecv, [t]);
    assert.equal(spritesIn(glowFar).length, 0, `pile ${pile}: no halo on the glow target stand-in`);
    assert.ok(spritesIn(v.userData.far).every(s => s.parent === unlistedFar), 'no extra halo sprite on the stand-in');
    assert.equal(glowFar.material.emissiveIntensity, 0);
  }
  // A vehicle whose only Molten mesh is a glow target has no fire entry and no fire lamp at all.
  for (const pile of [0, 1]) {
    const molten = moltenStd(), scene = new THREE.Group();
    const port = new THREE.Group(); port.name = 'port';
    port.add(new THREE.Mesh(standGeometry(), molten)); scene.add(port);
    const far = standIn(scene, meta);
    const v = buildPackVehicle(meta, scene.clone(true), far);
    const t = glowTrain(v);
    t.machine.pile = pile; t.update(0);
    const recv = collectReceiver(tex);
    Sky.prototype.collect.call(recv, v.userData.far);
    assert.equal(recv.fires.length, 0, `pile ${pile}: no fire entry for a glow-only Molten stand-in`);
    Sky.prototype._lamps.call(recv, 0.1, { position: new THREE.Vector3() });
    assert.equal(recv.lamps[0].intensity, 0, `pile ${pile}: no fire lamp`);
  }
});

test('glows: the loader keeps only validated fields, so manifest data cannot break halo sprites', () => {
  const v = haloVehicle([{ node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9,
    sprites: 42, haloLook: { bad: true }, level: 9, extra: 'no' }]);
  assert.equal(v.userData.glows.length, 1);
  const g = v.userData.glows[0];
  assert.equal('sprites' in g, false);
  assert.equal('haloLook' in g, false);
  assert.equal('extra' in g, false);
  assert.equal(g.level, 0);
  assert.equal(g.node, 'port');
  assert.equal(g.by, 'pile');
  assert.equal(g.colour, '#62e4ce');
  assert.equal(g.halo, 0.9);
  const t = glowTrain(v);
  t.machine.pile = 1; t.update(0);
  const recv = haloReceiver(1);
  assert.doesNotThrow(() => Sky.prototype.trainLamps.call(recv, [t]));
  assert.equal(g.sprites.length, 2);
  assert.equal(spritesIn(g.meshes[0]).length, 1);
});

test('glows: halos of a vehicle off the train list go dark and relight when it returns', () => {
  const v = haloVehicle();
  const t = glowTrain(v);
  t.machine.pile = 1; t.update(0);
  const recv = haloReceiver(1);
  const call = list => Sky.prototype.trainLamps.call(recv, list);
  const glow = v.userData.glows[0];
  call([t]);
  const s = spritesIn(glow.meshes[0])[0];
  near(s.material.opacity, 1, 1e-12);
  assert.equal(s.visible, true);
  recv.dark = 0; call([]);
  near(s.material.opacity, 0, 1e-12);
  assert.equal(s.visible, false);
  recv.dark = 1; call([t]);
  near(s.material.opacity, 1, 1e-12);
  recv.dark = 1; call([]);
  near(s.material.opacity, 0, 1e-12);
  assert.equal(s.visible, false);
  call([t]);
  near(s.material.opacity, 1, 1e-12);
  assert.equal(s.visible, true);
  // A train without any glows passed instead also leaves the dropped halo dark.
  const plainV = buildPackVehicle({ id: 'plain-for-halo', kind: 'train', train: { lengthM: 6 } }, glowRoot().scene);
  const plain = glowTrain(plainV);
  call([plain]);
  near(s.material.opacity, 0, 1e-12);
  assert.equal(s.visible, false);
});

test('glows: disposing a permanently removed vehicle releases its clones and halo material only', () => {
  const src = glowRoot();
  const meta = { id: 'dispose-test', kind: 'train', train: { lengthM: 6, glows: [
    { node: 'port', by: 'pile', colour: '#62e4ce', halo: 0.9 },
    { node: 'fins', by: 'pile', colour: '#902411', above: 0.6 },
  ] } };
  const v1 = buildPackVehicle(meta, src.scene.clone(true));
  const v2 = buildPackVehicle(meta, src.scene.clone(true));
  const t1 = glowTrain(v1), t2 = glowTrain(v2);
  t1.machine.pile = 1; t1.update(0);
  t2.machine.pile = 1; t2.update(0);
  const recv = haloReceiver(1);
  const scene = new THREE.Group();
  scene.add(t1.group, t2.group);
  Sky.prototype.trainLamps.call(recv, [t1, t2]);
  const g1 = v1.userData.glows.find(g => g.node === 'port');
  const g1fins = v1.userData.glows.find(g => g.node === 'fins');
  const g2 = v2.userData.glows.find(g => g.node === 'port');
  const clones1 = [...matsOfGlow(g1), ...matsOfGlow(g1fins)];
  const clones2 = [...matsOfGlow(g2), ...matsOfGlow(v2.userData.glows.find(g => g.node === 'fins'))];
  const disposed = [];
  for (const m of clones1) m.addEventListener('dispose', () => disposed.push(m));
  for (const m of clones2) m.addEventListener('dispose', () => disposed.push(m));
  const halo = g1.haloLook;
  assert.ok(halo);
  halo.addEventListener('dispose', () => disposed.push(halo));
  src.shared.addEventListener('dispose', () => disposed.push('shared'));
  src.second.addEventListener('dispose', () => disposed.push('shared2'));
  recv.fireLook.addEventListener('dispose', () => disposed.push('fireLook'));
  recv.fireLook.map.addEventListener('dispose', () => disposed.push('texture'));
  assert.ok(spritesIn(v1.userData.model).length > 0);
  // Permanent removal: take the vehicle out of the scene and dispose its glow resources.
  t1.group.remove(v1);
  disposeVehicle(v1);
  for (const m of clones1) assert.ok(disposed.includes(m), 'every cloned face material disposed');
  assert.equal(disposed.filter(m => m === halo).length, 1, 'halo material disposed once');
  for (const m of clones2) assert.ok(!disposed.includes(m), 'the other vehicle\'s clones untouched');
  assert.ok(!disposed.includes('shared') && !disposed.includes('shared2'), 'shared originals untouched');
  assert.ok(!disposed.includes('fireLook') && !disposed.includes('texture'), 'Sky fire material and texture untouched');
  assert.equal(spritesIn(v1.userData.model).length, 0, 'its halo sprites left the model');
  // The second vehicle from the same pack still glows afterwards.
  Sky.prototype.trainLamps.call(recv, [t2]);
  const s2 = spritesIn(g2.meshes[0])[0];
  near(s2.material.opacity, 1, 1e-12);
  assert.equal(s2.visible, true);
  for (const m of clones2) near(m.emissiveIntensity, 1, 1e-12);
});

test('glows: a vehicle without glows allocates no glow list and is not visited for halos', () => {
  const plain = buildPackVehicle({ id: 'plain-glows', kind: 'train', train: { lengthM: 6 } }, glowRoot().scene);
  assert.equal('glows' in plain.userData, false);
  const empty = buildPackVehicle({ id: 'empty-glows', kind: 'train', train: { lengthM: 6, glows: [] } }, glowRoot().scene);
  assert.equal('glows' in empty.userData, false);
  const recv = haloReceiver(1);
  const t = glowTrain(plain);
  Sky.prototype.trainLamps.call(recv, [t]);
  assert.equal('halosSeen' in recv, false);
  assert.equal(spritesIn(plain.userData.model).length, 0);
});

test('glows: disposing a vehicle without glows disposes nothing at all and leaves it drawable', () => {
  const texture = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({ map: texture });
  const geometry = new THREE.BoxGeometry(1, 1, 1);
  const model = new THREE.Group();
  model.add(new THREE.Mesh(geometry, material));
  const v = buildPackVehicle({ id: 'plain-dispose', kind: 'train', train: { lengthM: 6 } }, model);
  assert.equal('glows' in v.userData, false);
  const disposed = [];
  geometry.addEventListener('dispose', () => disposed.push('geometry'));
  material.addEventListener('dispose', () => disposed.push('material'));
  texture.addEventListener('dispose', () => disposed.push('texture'));
  const scene = new THREE.Group();
  scene.add(v);
  disposeVehicle(v);
  assert.deepEqual(disposed, [], 'no geometry, material or texture was disposed');
  assert.equal(v.parent, scene, 'still attached to the scene');
  assert.equal(v.userData.model, model, 'model still in the vehicle');
  assert.equal(material.map, texture, 'its texture map is still there');
  assert.ok(geometry.attributes.position && geometry.attributes.position.count > 0, 'its geometry is still intact');
  assert.ok(geometry.index && geometry.index.count > 0, 'its indices are still intact');
});

// Only the canvas used to paint the soft disc needs a browser.
function nightSky() {
  const ctx = { createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} };
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  try {
    const sky = new Sky(new THREE.Scene());
    sky.dark = 1;
    return sky;
  } finally { delete globalThis.document; }
}
const lampCar = (lamps = []) => buildPackVehicle({
  id: 'lamp-test', kind: 'train', train: { lengthM: 8, lamps },
}, new THREE.Group());
const pair = [
  { at: [1, 2, 3], kind: 'electric', sizeM: 0.2 },
  { at: [-1, 2, 3], kind: 'acetylene', sizeM: 0.25 },
];
const litSprites = v => v.children.filter(s => s.isSprite && s.visible && s.material.opacity > 0);
const powers = sky => sky.beams.map(b => b.intensity);

test('a moved engine supplies one fresh world matrix for both beams and their targets', () => {
  const sky = nightSky(), v = lampCar(pair), t = { vehicles: [v] };
  sky.trainLamps([t], t);
  v.position.set(20, 1, 5);
  let updates = 0;
  const update = v.updateWorldMatrix.bind(v);
  v.updateWorldMatrix = (...args) => { updates++; update(...args); };
  sky.trainLamps([t], t);
  for (const [i, reach] of [150, 110].entries()) {
    const spot = sky.beams[i], z = 5 - pair[i].at[0];
    assert.deepEqual(spot.position.toArray(), [23, 3, z]);
    assert.deepEqual(spot.target.position.toArray(), [23 + reach * 0.45, 1, z]);
  }
  assert.equal(updates, 1);
});


test('driving lamps sit on each glass and aim along the vehicle, with a small red tail', () => {
  const sky = nightSky(), v = lampCar(pair), t = { vehicles: [v] };
  v.position.set(10, 4, 20);
  v.rotation.y = Math.PI / 2;
  sky.trainLamps([t], t);
  const sprites = litSprites(v);
  assert.equal(sprites.length, 3);
  const [a, b, tail] = sprites;
  assert.deepEqual(a.position.toArray(), [3, 2, -1]);
  assert.deepEqual(b.position.toArray(), [3, 2, 1]);
  near(a.scale.x, 0.6); near(a.scale.y, 0.6); near(b.scale.x, 0.75);
  assert.equal(a.material.depthTest, true);
  assert.equal(a.material.color.getHex(), 0xfff0c8);
  assert.equal(tail.material.color.getHex(), 0xff2a1a);
  near(tail.position.x, -4); near(tail.scale.x, 0.54);
  assert.equal('lamps' in v.userData, false);
  assert.equal(sky.scene.children.filter(o => o.isSpotLight).length, 5);
  assert.deepEqual(powers(sky), [120, 80, 0, 0, 0]);
  const beam = sky.beams[0];
  near(beam.position.distanceTo(new THREE.Vector3(9, 6, 17)), 0);
  near(beam.target.position.distanceTo(new THREE.Vector3(9, 4, 17 - 150 * 0.45)), 0);
  assert.equal(beam.distance, 150);
  assert.equal(beam.color.getHex(), a.material.color.getHex());
  sky.dark = 0.25;
  sky.trainLamps([t], t);
  assert.equal(litSprites(v)[0], a);
  near(a.material.opacity, 0.4); near(beam.intensity, 48);
  sky.dark = 0.07;
  sky.trainLamps([t], t);
  assert.deepEqual(powers(sky), [0, 0, 0, 0, 0]);
  assert.ok(sky.beams.every(b => b.visible));
  assert.equal(litSprites(v).length, 0);
});

test('driving glows fade from the glass towards the cab, leaving the tail and beams alone', () => {
  const sky = nightSky(), v = lampCar(pair), t = { vehicles: [v] }, camera = new THREE.Camera();
  v.rotation.y = Math.PI / 2;
  camera.position.set(-1, 2, -10);
  sky.trainLamps([t], t, camera);
  const [a, , tail] = litSprites(v);
  near(a.material.opacity, 1);
  camera.position.set(4, 2, -3);
  sky.trainLamps([t], t, camera);
  near(a.material.opacity, 1 / 3);
  camera.position.set(0, 2, 0);
  sky.trainLamps([t], t, camera);
  assert.deepEqual(litSprites(v), [tail]);
  assert.deepEqual(powers(sky), [120, 80, 0, 0, 0]);
});

test('a lamp-less train at full darkness (night or mine) has only a tail', () => {
  const sky = nightSky(), v = lampCar(), t = { vehicles: [v] };
  sky.trainLamps([t], t);
  assert.deepEqual(litSprites(v).map(s => s.material.color.getHex()), [0xff2a1a]);
  assert.deepEqual(powers(sky), [0, 0, 0, 0, 0]);
});

test('propelling halves the engine lamps and adds a half lamp to the leading wagon only', () => {
  const sky = nightSky(), v = lampCar(pair), front = lampCar(), mid = lampCar();
  const t = { vehicles: [v, mid, front] };
  sky.trainLamps([t], t);
  t.vehicles.reverse();
  sky.trainLamps([t], t);
  assert.deepEqual(litSprites(v).map(s => s.material.opacity), [0.5, 0.5, 1]);
  assert.equal(litSprites(mid).length, 0);
  assert.equal(litSprites(front).length, 1);
  near(litSprites(front)[0].position.x, 4);
  near(litSprites(front)[0].position.y, 1.3);
  near(litSprites(front)[0].material.opacity, 0.5);
  assert.deepEqual(powers(sky), [60, 60, 40, 0, 0]);
});

test('going on shed leaves no light behind, returning relights the lamps', () => {
  const sky = nightSky(), v = lampCar(pair), t = { vehicles: [v] };
  sky.trainLamps([t], t);
  const old = litSprites(v);
  sky.trainLamps([], null);      // on shed and not the train the player is with
  assert.equal(litSprites(v).length, 0);
  assert.ok(old.every(s => !s.parent || !s.visible));
  assert.deepEqual(powers(sky), [0, 0, 0, 0, 0]);
  sky.trainLamps([t], t);
  assert.equal(litSprites(v).length, 3);
});

test('changing trains moves the beams, leaving other trains with their own glows only', () => {
  const sky = nightSky(), a = { vehicles: [lampCar(pair)] }, b = { vehicles: [lampCar(pair.slice(1))] };
  b.vehicles[0].position.x = 50;
  sky.trainLamps([a, b], a);
  sky.trainLamps([a, b], b);
  assert.deepEqual(powers(sky), [80, 0, 0, 0, 0]);
  near(sky.beams[0].position.x, 53);
  assert.equal(litSprites(a.vehicles[0]).length, 3);
});

test('the followed train is lit though it is not in the list yet (an engine on shed), and goes out when left', () => {
  const sky = nightSky(), v = lampCar(pair), shed = { vehicles: [v] }, other = { vehicles: [lampCar(pair)] };
  sky.trainLamps([other], shed);
  assert.deepEqual(powers(sky), [120, 80, 0, 0, 0]);
  assert.equal(litSprites(v).length, 3);
  sky.trainLamps([other], other);
  assert.equal(litSprites(v).length, 0);
});

test('switching to one beam and back reuses the five lights and clears spare beams', () => {
  const sky = nightSky(), v = lampCar(pair), t = { vehicles: [v] };
  sky.trainLamps([t], t);
  const lights = [...sky.beams];
  sky.setBeams('one');
  sky.trainLamps([t], t);
  assert.deepEqual(powers(sky), [170, 0, 0, 0, 0]);
  assert.deepEqual(sky.beams.map(b => b.visible), [true, true, false, false, false]);
  near(sky.beams[0].position.z, 0);
  assert.equal(litSprites(v).length, 3);
  sky.setBeams('each');
  sky.trainLamps([t], t);
  assert.deepEqual(powers(sky), [120, 80, 0, 0, 0]);
  assert.ok(lights.every((b, i) => b.visible && b === sky.beams[i]));
});

for (const flag of ['lampsOut', 'derailed']) test(flag + ' puts out the whole train until cleared', () => {
  const sky = nightSky(), v = lampCar(pair), rear = lampCar(), t = { vehicles: [v, rear] };
  sky.trainLamps([t], t);
  t[flag] = true;
  sky.trainLamps([t], t);
  assert.deepEqual(powers(sky), [0, 0, 0, 0, 0]);
  assert.equal(litSprites(v).length + litSprites(rear).length, 0);
  t[flag] = false;
  sky.trainLamps([t], t);
  assert.deepEqual(powers(sky), [120, 80, 0, 0, 0]);
  assert.equal(litSprites(v).length + litSprites(rear).length, 3);
});

test('a truck turns its glass, beam and aim together, leaving a body lamp fixed', () => {
  const model = new THREE.Group(), node = new THREE.Group(), sky = nightSky();
  model.rotation.y = Math.PI / 2;
  node.name = 'tank';
  model.add(node);
  const v = buildPackVehicle({ kind: 'train', train: {
    lengthM: 8, trucks: [{ name: 'front', nodes: ['tank'], restsOnZM: [2, 0] }],
    lamps: [{ ...pair[0], truck: 'front' }, pair[1]],
  } }, model, []);
  const t = { vehicles: [v] };
  sky.trainLamps([t], t);
  const truck = v.userData.trucks[0];
  // The two support points now run across the vehicle, centred at pack (2, 1).
  const frameAt = s => ({ pos: new THREE.Vector3(1, 0, -1 - s) });
  Train.prototype._swing.call({ frameAt, _p: new THREE.Vector3(), _q: new THREE.Vector3() }, model, truck, 0);
  sky.trainLamps([t], t);
  const [moving, fixed] = sky.fitted.get(t).sprites.map(s => s.sprite);
  const world = s => s.getWorldPosition(new THREE.Vector3());
  const glass = node.localToWorld(new THREE.Vector3(...pair[0].at));
  near(world(moving).distanceTo(glass), 0);
  near(sky.beams[0].position.distanceTo(glass), 0);
  near(sky.beams[0].target.position.distanceTo(node.localToWorld(new THREE.Vector3(1, 0, 3 + 150 * 0.45))), 0);
  near(world(fixed).distanceTo(new THREE.Vector3(3, 2, 1)), 0);
  near(sky.beams[1].position.distanceTo(world(fixed)), 0);
  v.userData.far.visible = true;
  model.visible = false;
  sky.trainLamps([t], t);
  near(world(moving).distanceTo(new THREE.Vector3(3, 2, -1)), 0);
});

const passing = (x, lamps = pair) => {
  const v = lampCar(lamps);
  v.position.x = x;
  return { vehicles: [v] };
};

test('far glare grows and caps, favours stronger lamps and leaves only a dim tail behind', () => {
  const sky = nightSky(), camera = new THREE.Camera();
  const t = passing(0, ['oil', 'arc'].map(kind => ({ at: [0, 2, 3], kind })));
  const draw = x => {
    camera.position.set(x, 2, 0);
    sky.trainLamps([t], null, camera);
    return litSprites(t.vehicles[0]);
  };
  const [oil, arc, tail] = draw(303);
  assert.ok(oil.scale.x > 0.75 && arc.material.opacity > oil.material.opacity);
  near(tail.material.opacity, oil.material.opacity / 3);
  assert.deepEqual(draw(-2000), [tail]);
  near(tail.scale.x, 14);
  draw(2000);
  near(arc.scale.x, 14);
  draw(43);
  near(arc.scale.x, 0.75);
  near(arc.material.opacity, 1);
});

test('the spare spot stays with its train until beaten for a full second or ineligible', () => {
  const sky = nightSky(), camera = new THREE.Camera();
  const close = [passing(15), passing(25)], mine = passing(0), a = passing(100), b = passing(200);
  function draw(time, trains = [mine, b, a, ...close], player = mine) {
    sky.t = time;
    sky.trainLamps(trains, player, camera);
    return sky.beams[4].position.x;
  }
  near(draw(0), 103);
  assert.deepEqual(powers(sky), [120, 80, 170, 170, 170]);
  near(sky.beams[4].position.z, 0);
  b.vehicles[0].position.x = 50;
  near(draw(1), 103);
  near(draw(1.99), 103);
  near(draw(2), 53);
  b.vehicles[0].position.x = 410;
  near(draw(2.1), 103);
  b.vehicles[0].position.x = 50;
  for (const flag of ['lampsOut', 'derailed']) {
    a[flag] = true;
    near(draw(3), 53);
    a[flag] = false;
    near(draw(3, [a, mine, ...close]), 103);
  }
  draw(4, [mine, b, a], a);
  near(sky.beams[0].position.x, 103);
  near(sky.beams[2].position.x, 3);
  sky.setBeams('one');
  draw(5);
  assert.deepEqual(powers(sky), [170, 170, 0, 0, 0]);
  sky.setBeams('each');
  near(draw(6), 53);
});

test('a three-lamp player leaves two spots for passing trains and a dark player leaves five', () => {
  const sky = nightSky(), camera = new THREE.Camera(), mine = passing(0, [...pair, pair[0]]);
  const others = [200, 50, 100, 500, 400, 350].map(x => passing(x));
  const draw = player => sky.trainLamps([player, ...others], player, camera);
  draw(mine);
  assert.deepEqual(powers(sky), [120, 80, 120, 170, 170]);
  assert.deepEqual(sky.beams.slice(3).map(s => s.position.x), [53, 103]);
  for (const player of [passing(0, []), { ...mine, lampsOut: true }, { ...mine, derailed: true }]) {
    draw(player);
    assert.deepEqual(powers(sky), [170, 170, 170, 170, 170]);
    assert.deepEqual(sky.beams.map(s => s.position.x).sort((a, b) => a - b), [53, 103, 203, 353, 403]);
  }
  sky.setBeams('one');
  draw(mine);
  assert.deepEqual(sky.beams.map(s => s.visible), [true, true, false, false, false]);
  assert.deepEqual(powers(sky), [170, 170, 0, 0, 0]);
  near(sky.beams[1].position.x, 53);
  draw(passing(0, []));
  assert.deepEqual(powers(sky), [0, 170, 0, 0, 0]);
  sky.setBeams('each');
  sky.trainLamps([mine], mine, camera);
  assert.deepEqual(powers(sky), [120, 80, 120, 0, 0]);
});

function sharedCars() {
  const sky = nightSky(), camera = new THREE.Camera();
  const shared = [new THREE.MeshStandardMaterial({ name: 'Glass' }),
    new THREE.MeshStandardMaterial({ name: 'Lamp glass', emissive: 0xffbb66 }), moltenStd()];
  const meta = { id: 'shared', kind: 'train', train: { lengthM: 8, lamps: pair } };
  const car = () => {
    const model = new THREE.Group();
    for (const m of shared) model.add(new THREE.Mesh(standGeometry(), m));
    const v = buildPackVehicle(meta, model, standIn(model, meta));
    sky.scene.add(v);
    return v;
  };
  const a = car(), b = car(), coach = car();
  const night = () => {
    sky.collect(sky.scene);
    sky.update(daylight(22), a.position, camera);
  };
  night();
  return { sky, a, b, coach, night };
}

test('lampsOut masks both models and fires of the whole consist without dimming a shared pack', () => {
  const { sky, a, b, coach, night } = sharedCars();
  const t = { vehicles: [a, coach] }, other = { vehicles: [b] };
  const draw = () => sky.trainLamps([t, other], t);
  const materials = v => [v.userData.model, v.userData.far].flatMap(root => root.children.map(o => o.material));
  const original = materials(a);
  assert.equal(original.length, 6);
  draw();
  t.lampsOut = true;
  draw();
  const copies = materials(a);
  night(); draw();
  for (const v of [a, coach]) {
    assert.ok(materials(v).every(m => m.emissiveIntensity === 0));
    assert.ok(spritesIn(v).every(s => !s.visible));
  }
  assert.ok(copies.every((m, i) => m === materials(a)[i]));
  assert.ok(materials(b).every(m => m.emissiveIntensity > 0));
  assert.ok(spritesIn(b).some(s => s.visible && s.material === sky.fireLook));
  t.vehicles.pop();
  draw();
  assert.ok(materials(coach).every(m => m.emissiveIntensity > 0));
  assert.ok(materials(a).every(m => m.emissiveIntensity === 0));
  t.lampsOut = false;
  draw();
  assert.ok(original.every((m, i) => m === materials(a)[i] && m.emissiveIntensity > 0));
  assert.ok(spritesIn(coach).some(s => s.visible && s.material === sky.fireLook));
});

test('selecting a shed engine lights its lamps until left, leaving windows and fire on', () => {
  const { sky, a } = sharedCars(), t = { vehicles: [a] };
  const draw = followed => sky.trainLamps([], followed, null, [{ train: t }]);
  for (const selected of [false, true, false]) {
    draw(selected ? t : null);
    const [glass, lamp, fire] = a.userData.model.children.map(o => o.material);
    assert.ok(glass.emissiveIntensity > 0 && fire.emissiveIntensity > 0);
    assert.equal(lamp.emissiveIntensity > 0, selected);
    assert.equal(litSprites(a).length, selected ? 3 : 0);
    assert.equal(sky.beams.some(b => b.intensity > 0), selected);
  }
  sky.trainLamps([t], null);
  assert.equal(litSprites(a).length, 3);
});

for (const start of ['speed', 'throttle']) test('a waiting train stays dark until first ' + start + ' and stays lit on return', () => {
  const sky = nightSky(), track = buildTrack(DEFAULT_LAYOUT), v = lampCar(pair);
  const t = new Train(track, [v], []);
  t.place(locate(track, 'start', 100));
  t.waits = 'park'; t.parked = true;
  const draw = () => { t.update(0); sky.trainLamps([t], t); return litSprites(v).length; };
  assert.equal(draw(), 0);
  t.auto = false;
  assert.equal(draw(), 0);
  t[start] = 0.2;
  assert.equal(draw(), 3);
  Object.assign(t, { speed: 0, throttle: 0, auto: true, parked: true });
  assert.equal(draw(), 3);
});

test('lampsOut hides a hot machine and its halo without changing the machine level', () => {
  const sky = nightSky(), v = haloVehicle(), t = glowTrain(v);
  t.machine.pile = 1;
  t.update(0);
  for (const off of [false, true, false]) {
    t.lampsOut = off;
    if (off) t.update(0);    // clear the blackout without stepping the machine again
    sky.trainLamps([t], t);
    const g = v.userData.glows[0];
    near(g.level, 1);
    for (const m of matsOfGlow(g)) near(m.emissiveIntensity, off ? 0 : 1);
    assert.equal(g.sprites[0].visible, !off);
  }
});
