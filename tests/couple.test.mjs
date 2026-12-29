import { test } from 'node:test';
import assert from './assert.mjs';
import { MEET, FIND_M, meeting, canCouple, setDownFault, comesUpon } from '../src/couple.js';

test('a meeting is a coupling, a jolt or an accident by its speed, whichever way it is made', () => {
  assert.deepEqual([0, 1.6, 2, -2].map(v => meeting(v)), ['couple', 'couple', 'couple', 'couple']);
  assert.deepEqual([2.01, 3, 4, -4].map(v => meeting(v)), ['jolt', 'jolt', 'jolt', 'jolt']);
  assert.deepEqual([4.01, 6.7, -9].map(v => meeting(v)), ['accident', 'accident', 'accident']);
});
test('with accidents off no meeting is an accident', () => {
  assert.deepEqual([1, 3, 4.01, 30].map(v => meeting(v, false)), ['couple', 'jolt', 'jolt', 'jolt']);
});
test('the figures are the yard\'s own, and a draw-up is a quiet coupling', () => {
  assert.deepEqual([MEET.gap, MEET.drawUp, MEET.bump, MEET.near, MEET.drawUpS, MEET.righted], [0.6, 1.6, 4, 30, 40, 90]);
  assert.ok(MEET.drawUp < MEET.easy && MEET.easy < MEET.bump && MEET.tell < MEET.drawUp);
  assert.equal(meeting(MEET.drawUp + 0.1), 'couple');
  assert.equal(FIND_M, 40);
});
const STANDARD = {}, FOUR = { gauge: 'both' }, NARROW = { gauge: 'narrow' };
const engine = (name, can = ['standard'], couples) => ({ name, can, couples });
test('who couples: both must couple, and each must have rails where they meet', () => {
  assert.equal(canCouple(engine('Tilly'), engine('wagons'), STANDARD), '');
  assert.equal(canCouple(engine('Gadfly', ['standard'], false), engine('wagons'), STANDARD), 'Gadfly does not couple');
  assert.equal(canCouple(engine('Tilly'), engine('the trolley', ['standard'], false), STANDARD), 'the trolley does not couple');
  // the two gauges couple on four rails, and nowhere else
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), FOUR), '');
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), NARROW), 'Tilly has no rails there');
  assert.equal(canCouple(engine('Tilly'), engine('tubs', ['narrow']), STANDARD), 'tubs has no rails there');
  assert.equal(canCouple(engine('Halcyon', ['standard', 'narrow']), engine('tubs', ['narrow']), NARROW), '');
});
test('where wagons may be set down: anywhere but points, a changer, a crossing or a turntable', () => {
  assert.equal(setDownFault([{ piece: 'S16' }, { piece: 'R104', gauge: 'both' }, { piece: 'S16', yard: true }]), '');
  assert.equal(setDownFault([]), '');
  assert.equal(setDownFault([{ piece: 'S16' }, { piece: 'SW144R', sw: {} }]), 'not on points');
  assert.equal(setDownFault([{ piece: 'CH16', changer: true, gauge: 'both' }]), 'not on the gauge changer');
  assert.equal(setDownFault([{ piece: 'S16', crossing: {} }]), 'not on a crossing');
  assert.equal(setDownFault([{ piece: 'TT96' }]), 'not on a turntable');
  assert.equal(setDownFault([{ piece: 'yard' }]), 'not on a turntable');
});
test('a hidden thing is come upon by a train under the player\'s hand within reach, and by nothing else', () => {
  // (an engine at x and one wagon 20 m further along)
  const at = (x, auto = false, hidden = false) => ({ auto, hidden, vehicles: [{ position: { x, y: 0, z: 0 } }, { position: { x: x + 20, y: 0, z: 0 } }] });
  const place = [{ x: 0, y: 0, z: 0 }];
  assert.equal(comesUpon(at(39.9), place), true);
  assert.equal(comesUpon(at(40.1), place), false);
  assert.equal(comesUpon(at(-59.9), place), true);                      // its wagon is the nearer, at 39.9 m
  assert.equal(comesUpon(at(-60.1), place), false);
  assert.equal(comesUpon({ auto: false, vehicles: [{ position: { x: 30, y: 30, z: 0 } }] }, place), false);   // 42 m off, in a straight line
  assert.equal(comesUpon(at(10, true), place), false);                  // its own driver has it
  assert.equal(comesUpon(at(10, false, 'train-loco-gyro'), place), false);   // it is hidden itself
  assert.equal(comesUpon(at(10), []), false);
  assert.equal(comesUpon(at(15), place, 10), false);
  assert.equal(comesUpon(null, place), false);
  assert.equal(comesUpon.length, 2);                                    // a train and places: nowhere to put a camera
});
