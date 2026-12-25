// Tests for the engine side of machine parts (src/train.js): the pack loader and how a part in
// a swinging truck composes with it. three.js works in Node without a renderer, so a stub scene
// graph (a Group built here) stands for the loaded model, and a real compiled track stands for
// the line.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildPackVehicle, Train } from '../src/train.js';
import { DEFAULT_LAYOUT, locate } from '../src/layout.js';
import { buildTrack } from '../src/world.js';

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
