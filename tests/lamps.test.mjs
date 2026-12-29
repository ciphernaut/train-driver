import test from 'node:test';
import assert from './assert.mjs';
import { Group } from 'three';
import { buildPackVehicle, placeholderLoco, placeholderCoach, placeholderCrane } from '../src/train.js';
import { KINDS, takeLamps, checkLamps, lampPlan, glowFade, lampState, glareSize } from '../src/lamps.js';

const basic = { at: [0, 2, 4] };
const pair = [basic, { at: [1, 1, 3], kind: 'electric', sizeM: 0.2, colour: '#abcdef', reachM: 90 }];
const headlamp = { at: [0, 1.663, 3.75], colour: '#dfe9ff', reachM: 180, arc: true };
const bad = [null, { at: [1, 2] }, { at: [0, Infinity, 1] }, { kind: 'gas' }, { kind: 'constructor' },
  { sizeM: '0.2' }, { sizeM: 0.049 }, { sizeM: 1.01 }, { colour: '#abc' },
  { reachM: 0 }, { reachM: 301 }, { extra: true }].map(x => x && { ...basic, ...x });

test('the five lamp kinds rise in power from oil to arc and sealed', () => {
  assert.deepEqual(Object.keys(KINDS).sort(), ['acetylene', 'arc', 'electric', 'oil', 'sealed']);
  const { oil, acetylene, electric, arc, sealed } = KINDS;
  assert.ok(oil.power < acetylene.power && acetylene.power < electric.power &&
    electric.power < arc.power && arc.power <= sealed.power);
  for (const k of Object.values(KINDS)) assert.match(k.colour, /^#[0-9a-f]{6}$/i);
});

test('takeLamps fills defaults and keeps overrides', () => {
  assert.deepEqual(takeLamps({ lamps: pair }), { problems: [], lamps: [
    { ...basic, kind: 'oil', sizeM: 0.25, colour: '#ffe2a8', reachM: 60, power: 40, flicker: 'waver' },
    { ...pair[1], power: 120, flicker: 'none' },
  ] });
  assert.deepEqual(takeLamps({}), { lamps: [], problems: [] });
});

test('takeLamps reports each bad lamp once and leaves the others burning', () => {
  for (const entry of bad) {
    const { lamps, problems } = takeLamps({ lamps: [basic, entry, pair[1]] });
    assert.deepEqual(lamps, takeLamps({ lamps: pair }).lamps);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /lamps\[1\]/);
  }
  const { lamps, problems } = takeLamps({ lamps: basic });
  assert.deepEqual(lamps, []);
  assert.equal(problems.length, 1);
});

test('the old gyro headlamp reads as one arc unless lamps is present', () => {
  assert.deepEqual(takeLamps({ headlamp }), { problems: [], lamps: [
    { at: headlamp.at, kind: 'arc', sizeM: 0.25, colour: '#dfe9ff', reachM: 180, power: 170, flicker: 'arc' },
  ] });
  assert.equal(takeLamps({ headlamp: basic }).lamps[0].kind, 'oil');
  assert.deepEqual(takeLamps({ headlamp, lamps: [] }), { problems: [], lamps: [] });
});

test('checkLamps returns good lamps and throws on malformed lists or entries', () => {
  assert.deepEqual(checkLamps({ lamps: pair }), takeLamps({ lamps: pair }).lamps);
  for (const entry of bad) assert.throws(() => checkLamps({ lamps: [basic, entry] }), /lamps\[1\]/);
  assert.throws(() => checkLamps({ lamps: basic }), /lamps/);
});

const vehicle = lamps => ({ lengthM: 8, lamps: checkLamps({ lamps }) });
const oils = n => vehicle(Array.from({ length: n }, (_, i) => ({ at: [i, 2, 4] })));

test('each keeps every glow and all the power in up to three beams', () => {
  for (const [n, count] of [[0, 0], [1, 1], [2, 2], [3, 3], [5, 3]]) {
    const { glows, beams } = lampPlan([oils(n)], { mode: 'each' });
    assert.equal(glows.length, n);
    assert.ok(glows.every(g => g.level === 1 && g.vehicle === 0));
    assert.equal(beams.length, count);
    assert.equal(beams.reduce((sum, b) => sum + b.power, 0), n * 40);
  }
});

test('one beam starts at the mean and caps combined power at 170 without changing glows', () => {
  for (const n of [0, 1, 2, 3, 5]) {
    const train = [oils(n)];
    const { glows, beams } = lampPlan(train, { mode: 'one' });
    assert.deepEqual(glows, lampPlan(train).glows);
    assert.equal(beams.length, n ? 1 : 0);
    if (n) {
      assert.deepEqual(beams[0].at, [(n - 1) / 2, 2, 4]);
      assert.equal(beams[0].power, Math.min(40 * n, 170));
    }
  }
});

test('nearest beams merge on their own vehicle with the stronger lamp’s properties', () => {
  const engine = vehicle([basic, { at: [1, 2, 4] }, { at: [0, 2.2, 4], kind: 'arc' }]);
  const train = [oils(0), engine, oils(1)];
  const { beams } = lampPlan(train);
  assert.equal(beams.length, 3);
  assert.deepEqual(beams.find(b => b.power === 105), {
    vehicle: 1, at: [0, 2.1, 4], power: 105, colour: '#dfe9ff', reachM: 180, flicker: 'arc',
  });
  assert.deepEqual(lampPlan(train, { mode: 'one' }).beams, [
    { vehicle: 0, at: [0, 1.3, 4], power: 145, colour: '#dfe9ff', reachM: 180, flicker: 'arc' },
  ]);
});

test('two oil lamps behind two wagons burn at half power with one more on the front', () => {
  const train = [{ lengthM: 10, lamps: [] }, oils(0), oils(2)];
  const { glows, beams } = lampPlan(train);
  assert.equal(glows.length, 3);
  assert.ok(glows.every(g => g.level === 0.5));
  assert.equal(glows.filter(g => g.vehicle === 2).length, 2);
  assert.deepEqual(glows.find(g => g.vehicle === 0).at, [0, 1.3, 5]);
  assert.deepEqual(beams.map(b => b.power), [20, 20, 20]);
  const one = lampPlan(train, { mode: 'one' });
  assert.equal(one.beams.length, 1);
  assert.equal(one.beams[0].vehicle, 0);
  assert.equal(one.beams[0].power, 60);
});

test('out extinguishes even the tail on the last vehicle', () => {
  const train = [oils(1), { lengthM: 12, lamps: [] }];
  assert.deepEqual(lampPlan(train).tail, { vehicle: 1, at: [0, 1.25, -6], sizeM: 0.18 });
  assert.deepEqual(lampPlan(train, { out: true }), { glows: [], beams: [], tail: null });
});

test('a lone vehicle without driving lamps still has a tail', () => {
  assert.deepEqual(lampPlan([oils(0)]), {
    glows: [], beams: [], tail: { vehicle: 0, at: [0, 1.25, -4], sizeM: 0.18 },
  });
});

test('the glow fades linearly as the camera moves behind the lamp', () => {
  assert.deepEqual([1, 0.2, 0.05, -0.1, -1].map(glowFade), [1, 1, 0.5, 0, 0]);
});

function load(train) {
  return buildPackVehicle({ id: 'lamp-test', kind: 'train', train: { lengthM: 8, ...train } }, new Group());
}

test('the loader stores the two checked driving lamps apart from the sprites', () => {
  const { userData } = load({ lamps: pair });
  assert.equal(userData.lampSpec.length, 2);
  assert.deepEqual(userData.lampSpec, checkLamps({ lamps: pair }));
  assert.equal(userData.lamps, undefined);
});

test('the loader keeps good lamps and warns once about a bad one', t => {
  const warn = t.mock.method(console, 'warn', () => {});
  const v = load({ lamps: [basic, { ...basic, kind: 'gas' }, pair[1]] });
  assert.equal(warn.mock.callCount(), 1);
  assert.match(warn.mock.calls[0].arguments[0], /lamp-test.*lamps\[1\]/);
  assert.deepEqual(v.userData.lampSpec, checkLamps({ lamps: pair }));
});

test('the loader still accepts an old headlamp', () => {
  assert.deepEqual(load({ headlamp }).userData.lampSpec, takeLamps({ headlamp }).lamps);
});

test('pack vehicles without lamps and all three built-in vehicles have empty lamp lists', () => {
  for (const v of [load({}), placeholderLoco(), placeholderCoach(), placeholderCrane()])
    assert.deepEqual(v.userData.lampSpec, []);
});

test('a pack with no train block has no lamps and no problem', () => {
  assert.deepEqual(takeLamps(undefined), { lamps: [], problems: [] });
});

test('only a named truck on this vehicle can carry a lamp', () => {
  const truck = 'front engine', trucks = [{ name: truck }];
  const arc = { ...basic, kind: 'arc', truck };
  const lamps = checkLamps({ trucks, lamps: [arc] });
  assert.equal(lamps[0].truck, truck);
  const bad = { trucks, lamps: [arc, { ...basic, truck: 'missing' }] };
  assert.throws(() => checkLamps(bad), /lamps\[1\].*truck/);
  assert.deepEqual(takeLamps(bad).lamps, lamps);
  assert.equal(takeLamps(bad).problems.length, 1);
  assert.throws(() => checkLamps({ lamps: [arc] }), /truck/);
  const car = { lengthM: 8, lamps: [...lamps, ...oils(3).lamps] };
  for (const mode of ['one', 'each']) {
    const plan = lampPlan([car], { mode });
    assert.equal(plan.glows[0].truck, truck);
    assert.equal(plan.beams[0].truck, truck);
  }
  const pushed = lampPlan([oils(0), car]);
  assert.equal(pushed.glows[0].truck, undefined);
  assert.equal(pushed.beams[0].truck, undefined);
});

test('glare keeps glass scale up close, an angular floor at distance and a fourteen metre cap', () => {
  assert.equal(glareSize(0.05, 40), 3 * 0.05);
  assert.equal(glareSize(0.3, 50), 3 * 0.3);
  const angle = d => 2 * Math.atan(glareSize(0.2, d) / (2 * d)) * 180 / Math.PI;
  assert.ok(Math.abs(angle(150) - 0.9) < 1e-9);
  assert.ok(Math.abs(angle(150) - angle(300)) < 1e-9);
  assert.equal(glareSize(0.2, 2000), 14);
});

test('waiting and mission darkness override selection, shed duty and derailment', () => {
  assert.equal(lampState({}), 'lit');
  assert.equal(lampState({ waiting: true, followed: true }), 'dark');
  assert.equal(lampState({ lampsOut: true, onShed: true }), 'dark');
  assert.equal(lampState({ lampsOut: true, derailed: true }), 'dark');
  assert.equal(lampState({ derailed: true, followed: true }), 'cab');
  assert.equal(lampState({ onShed: true }), 'cab');
  assert.equal(lampState({ onShed: true, followed: true }), 'lit');
});
