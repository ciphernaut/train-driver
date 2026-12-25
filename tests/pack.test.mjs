// The pack check for machine parts (Task 4): whatever checkMoving refuses, the pack check
// refuses, and a moving node must be a direct child of the root, unturned and unscaled.
// A three.js Group built in the test stands for the model.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { checkExtras } from '../generators/pack.mjs';

const model = () => { const s = new THREE.Group(); for (const n of ['fixed', 'propeller', 'wheelset_1']) { const o = new THREE.Group(); o.name = n; s.add(o); } return s; };
const meta = extra => ({ wheelsets: [{ node: 'wheelset_1', zM: 0, radiusM: 0.3 }], ...extra });
const spin = { node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 };

test('a pack with none of the new fields passes', () => checkExtras(model(), meta({})));

test('a good moving part passes', () => checkExtras(model(), meta({ moving: [spin] })));

test('a moving node must be in the model', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'fan' }] })), /fan/));

test('a moving node must be a direct child of the root, unturned and unscaled', () => {
  const nested = model();
  nested.getObjectByName('fixed').add(nested.getObjectByName('propeller'));
  assert.throws(() => checkExtras(nested, meta({ moving: [spin] })), /propeller/);
  const turned = model();
  turned.getObjectByName('propeller').rotation.y = 0.1;
  assert.throws(() => checkExtras(turned, meta({ moving: [spin] })), /propeller/);
  const scaled = model();
  scaled.getObjectByName('propeller').scale.setScalar(2);
  assert.throws(() => checkExtras(scaled, meta({ moving: [spin] })), /propeller/);
});

test('a wheelset cannot also be a machine part', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, node: 'wheelset_1' }] })), /wheelset_1/));

test('whatever checkMoving refuses, the pack check refuses', () => assert.throws(() => checkExtras(model(), meta({ moving: [{ ...spin, by: 'pile' }] })), /pile/));

test('couples and tyres are true or false', () => {
  checkExtras(model(), meta({ couples: false, tyres: true }));
  assert.throws(() => checkExtras(model(), meta({ couples: 'no' })), /couples/);
  assert.throws(() => checkExtras(model(), meta({ tyres: 1 })), /tyres/);
});

test('moving, when the manifest has it, is a list', () => {
  checkExtras(model(), meta({}));
  for (const moving of [false, null, { node: 'propeller', kind: 'spin', axis: 'z', by: 'revs', perMin: 900 }])
    assert.throws(() => checkExtras(model(), meta({ moving })), /moving is not a list/);
});
