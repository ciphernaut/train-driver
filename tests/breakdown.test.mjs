// Derailments and accidents (src/train.js): which is which, how far each slides, who may put
// their own train back, and that the breakdown crane never comes off.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildPackVehicle, Train, WRECK_SPEED, ROCKET } from '../src/train.js';
import { DEFAULT_LAYOUT, locate } from '../src/layout.js';
import { buildTrack } from '../src/world.js';

const track = buildTrack(DEFAULT_LAYOUT);
const train = (speed = 12) => {
  const m = new THREE.Group(), body = new THREE.Object3D();
  body.name = 'body'; m.add(body);
  const t = new Train(track, [buildPackVehicle({ id: 'test', kind: 'train', train: { lengthM: 6 } }, m)], []);
  t.place(locate(track, 'start', 1100));
  t.auto = false; t.throttle = 0; t.speed = speed;
  t.update(0);
  return t;
};
const settle = t => { for (let i = 0; i < 600 && t.derailed?.v !== 0; i++) t.update(0.05); t.update(0.05); };

test('a derailment is a small thing: a few metres beside the rails, and three seconds to set back', () => {
  const t = train(12);
  t.derail(1);
  assert.equal(t.derailed.minor, true);
  settle(t);
  assert.ok(Math.abs(t.derailed.slide) < 8, `slid ${t.derailed.slide} m`);
  assert.match(t.status, /^off the rails: /);
  t.derailed.lift = true;
  let s = 0; for (; s < 20 && t.derailed; s += 0.05) t.update(0.05);
  assert.ok(s > 2.5 && s < 4, `set back in ${s} s`);
});

test('an accident is the wreck it was: it ploughs on, and takes seven seconds to set back', () => {
  const t = train(40);
  t.derail(1, true);
  assert.ok(!t.derailed.minor);
  settle(t);
  assert.ok(Math.abs(t.derailed.slide) > 20, `slid ${t.derailed.slide} m`);
  assert.match(t.status, /^wrecked: /);
  t.derailed.lift = true;
  let s = 0; for (; s < 20 && t.derailed; s += 0.05) t.update(0.05);
  assert.ok(s > 6.5 && s < 8, `set back in ${s} s`);
});

test('only a rail explorer is put back by its own party', () => {
  const plain = train(), explorer = train();
  explorer.engine = { ...explorer.engine, oldTrack: 3 };
  plain.derail(1); explorer.derail(1);
  assert.equal(plain.selfRecovers, false);
  assert.equal(plain.recover(), false);
  assert.ok(plain.derailed);
  assert.equal(explorer.selfRecovers, true);
  assert.equal(explorer.recover(), true);
  assert.equal(explorer.derailed, null);
  assert.equal(explorer.speed, 0);
  assert.equal(explorer.recover(), false);            // nothing to put back
});

test('a train that has no accidents never comes off, whatever asks', () => {
  const t = train(40);
  t.accidents = false;
  t.derail(1, true);
  assert.equal(t.derailed, null);
});

test('the speed above which coming off is always an accident is about 100 km/h', () => {
  assert.ok(WRECK_SPEED * 3.6 > 90 && WRECK_SPEED * 3.6 < 110);
});

test('the crane on its way lights its rocket once, goes far faster than it hurries, and still pulls up at the wreck', () => {
  const wreck = train(0), crane = train(0);
  wreck.place(locate(track, 'start', 2600)); wreck.unsignalled = true; wreck.update(0);
  wreck.derail(1);
  crane.place(locate(track, 'start', 300)); crane.unsignalled = true; crane.accidents = false; crane.auto = true;
  crane.errand = { train: wreck, pos: wreck.frameAt(wreck.s - wreck.length / 2).pos.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 };
  crane.reroute();
  let top = 0, lit = 0, was = false, s = 0;
  for (; s < 400 && !crane.errand.arrived; s += 0.05) {
    crane.update(0.05);
    top = Math.max(top, crane.speed);
    if (crane.burning && !was) lit++;
    was = crane.burning;
  }
  assert.ok(crane.errand.arrived, `arrived (after ${s} s, at ${crane.status})`);
  assert.ok(lit >= 1, 'the rocket was lit');
  assert.ok(crane.errand.rocket.t <= 20.05, `burned ${crane.errand.rocket.t} s`);
  assert.ok(top > 45 && top <= ROCKET + 0.5, `top speed ${top} m/s`);
  assert.equal(crane.burning, false);
  const mid = crane.frameAt(crane.s - crane.length / 2).pos;
  assert.ok(mid.distanceTo(crane.errand.pos) < 30, `drew up ${mid.distanceTo(crane.errand.pos)} m from it`);
  assert.equal(crane.derailed, null);
});
