// The time of day (src/daylight.js): the sun's path, a light for every hour, and the clock.
import test from 'node:test';
import assert from './assert.mjs';
import { daylight, underground, HAZE, UNDER, advance, clock, sunHeight, SUNRISE, SUNSET } from '../src/daylight.js';

test('the sun is on the horizon at sunrise and sunset, high at midday, under at midnight', () => {
  assert.ok(Math.abs(sunHeight(SUNRISE)) < 1e-9 && Math.abs(sunHeight(SUNSET)) < 1e-9);
  assert.ok(sunHeight(13) > 55);
  assert.ok(sunHeight(1) < -25);
  assert.equal(sunHeight(37), sunHeight(13));
  assert.equal(sunHeight(-11), sunHeight(13));
});

test('every quarter hour has a whole light: numbers in range, unit directions, the lamp above the ground', () => {
  for (let h = 0; h < 24; h += 0.25) {
    const d = daylight(h);
    for (const k of ['sun', 'hemiSky', 'hemiGround', 'skyTint', 'horizon', 'zenith', 'fog', 'light']) assert.ok(Number.isInteger(d[k]) && d[k] >= 0 && d[k] <= 0xffffff, `${k} at ${h}`);
    for (const k of ['sky', 'dark', 'stars']) assert.ok(d[k] >= 0 && d[k] <= 1, `${k} at ${h}`);
    assert.ok(d.hemiPower > 0.2 && d.lightPower >= 0 && d.env > 0);
    for (const v of [d.sunDir, d.lightDir]) assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-9);
    assert.ok(d.lightDir[1] > 0.15, `the lamp at ${h}`);
  }
});

test('nothing jumps: a minute on, the light has hardly changed', () => {
  for (let h = 0; h < 24; h += 1 / 60) {
    const a = daylight(h), b = daylight(h + 1 / 60);
    for (const k of ['hemiPower', 'sky', 'env', 'dark', 'stars']) assert.ok(Math.abs(a[k] - b[k]) < 0.03, `${k} at ${h}`);
    assert.ok(Math.abs(a.lightPower - b.lightPower) < 0.09, `lamp at ${h}: ${a.lightPower} ${b.lightPower}`);
  }
});

test('day is day and night is night', () => {
  const noon = daylight(13), dusk = daylight(20.6), night = daylight(1);
  assert.equal(noon.dark, 0); assert.equal(noon.sky, 1); assert.equal(noon.light, noon.sun);
  assert.ok(dusk.dark > 0.2 && dusk.dark < 0.8 && dusk.stars === 0);
  assert.equal(night.dark, 1); assert.equal(night.sky, 0); assert.ok(night.stars > 0.9);
  assert.notEqual(night.light, night.sun);
  assert.ok(night.lightPower > 0.3 && night.lightPower < noon.lightPower / 2);
  // The afternoon the game always had: the sun where it stood before there was a clock.
  const was = daylight(16.5).sunDir, old = [0.55, 0, 0.35];
  assert.ok(Math.abs(Math.atan2(was[2], was[0]) - Math.atan2(old[2], old[0])) < 1e-9);
});

test('the clock: a day takes the minutes asked, the dark hours go faster, nought stops it', () => {
  assert.equal(advance(10, 60, 0), 10);
  assert.ok(Math.abs(advance(10, 60, 24) - 11) < 1e-9);
  assert.ok(Math.abs(advance(23, 60, 24) - 2) < 1e-9);
  assert.ok(Math.abs(advance(20, 60, 48) - 20.5) < 1e-9);
  assert.equal(clock(18.75), '18:45'); assert.equal(clock(24), '00:00'); assert.equal(clock(-0.5), '23:30');
});

// --- in a mine ---
test('in the open the light is the day\'s own, the very same', () => {
  for (const h of [0, 6, 12, 21.5]) { const d = daylight(h); assert.equal(underground(d, 0), d); assert.equal(underground(d, -1, true), d); }
});
test('deep in a dark mine there is no light of the day\'s at any hour, and the lamps are wanted', () => {
  for (const h of [0, 6, 12, 21.5]) {
    const u = underground(daylight(h), 1);
    assert.deepEqual([u.sunPower, u.lightPower, u.hemiPower, u.env, u.sky, u.stars, u.fog, u.horizon, u.zenith, u.dark], [0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
    assert.deepEqual([u.fogNear, u.fogFar], [UNDER.near, UNDER.far]);
    assert.deepEqual([u.sunDir, u.lightDir, u.hour], [daylight(h).sunDir, daylight(h).lightDir, daylight(h).hour]);
  }
});
test('lit, a mine has a low warm light of its own and is seen further', () => {
  const u = underground(daylight(12), 1, true);
  assert.deepEqual([u.hemiPower, u.hemiSky, u.hemiGround, u.fogNear, u.fogFar, u.dark, u.lightPower], [UNDER.hemi, UNDER.hemiSky, UNDER.hemiGround, UNDER.litNear, UNDER.litFar, 1, 0]);
});
test('nothing jumps on the way in, and it only gets darker', () => {
  for (const lit of [false, true]) for (const h of [0, 12]) {
    const day = daylight(h);
    let last = underground(day, 0.0001, lit);
    assert.ok(Math.abs(last.hemiPower - day.hemiPower) < 0.01 && Math.abs(last.fogFar - HAZE.far) < 1);
    for (let d = 0.01; d <= 1.0001; d += 0.01) {
      const u = underground(day, d, lit);
      assert.ok(u.dark >= last.dark - 1e-9 && u.lightPower <= last.lightPower + 1e-9);
      assert.ok(Math.abs(u.hemiPower - last.hemiPower) < 0.02 && Math.abs(u.fogFar - last.fogFar) < 20 && Math.abs(u.dark - last.dark) < 0.02);
      last = u;
    }
  }
});
