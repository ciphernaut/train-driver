// Tests for src/voices.js: continuous voices (drones). An engine driven by something other
// than pistons has tones and noise that follow its machine (src/drive.js) rather than beating
// with the wheels. ROSTER's one such engine is the propeller trolley, the Gadfly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DRONES, droneVariant, plainRms, dronePlan, droneNow, droneLines, tyreHum, voiceFor, voiceLine, wheelRumble } from '../src/voices.js';
import { ROSTER } from '../src/roster.js';

const read = name => JSON.parse(readFileSync(new URL(`./fixtures/voices/${name}.json`, import.meta.url), 'utf8'));
const twoCyl = read('test-two-cyl');
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol, `${a} is not near ${b}`);
const through = (hz, q, sampleRate = 44100) => Math.sqrt(1 / 3) * Math.sqrt(Math.min(1, Math.PI * hz / (q * sampleRate)));
const gadfly = { ...ROSTER['train-loco-prop'], id: 'train-loco-prop' };
const full = { revs: 1, draught: 1 }, idle = { revs: 0.25, draught: 0.15 };

test('an engine with no drive has no continuous voice, and its voice is what it was', () => {
  for (const [id, e] of Object.entries(ROSTER)) if (!e.drive) {
    assert.equal(dronePlan({ ...e, id }), null);
    assert.ok(!('drone' in voiceFor({ ...e, id }, [twoCyl])));
  }
  assert.equal(dronePlan(null), null);
  assert.equal(dronePlan({ drive: 'nope' }), null);
});

test('the variant that will play', () => {
  assert.equal(droneVariant('prop', 'rasp'), 'rasp');
  for (const bad of ['gone', '', undefined, null, 7, 'constructor']) assert.equal(droneVariant('prop', bad), 'putter');
  assert.equal(droneVariant('nope', 'rasp'), null);
  assert.equal(droneVariant(undefined, 'rasp'), null);
  assert.equal(dronePlan(gadfly).variant, 'putter');
  assert.equal(dronePlan(gadfly, 'rasp').variant, 'rasp');
  assert.equal(dronePlan(gadfly, 'gone').variant, 'putter');
});

test('the plain exhaust beat it is set against', () => near(plainRms(0, 0), 0.316261729905652));

test('at full revs every variant is half as loud as a plain exhaust beat', () => {
  for (const v of Object.keys(DRONES.prop.variants)) {
    const p = dronePlan(gadfly, v);
    near(Math.hypot(...droneNow(p, full).map(l => l.rms)), 0.5 * plainRms(0, 0));
  }
});

test('the tones are where the machine puts them', () => {
  const p = dronePlan(gadfly), [eng, prop, wash] = droneNow(p, full), [eng0, prop0, wash0] = droneNow(p, idle);
  near(eng.hz, 80); near(prop.hz, 30); near(wash.hz, 1200); near(eng0.hz, 20); near(prop0.hz, 7.5);
  assert.equal(wash0.gain, 0);
  assert.ok(eng0.gain > 0);            // at idle the engine putters and there is no wash
});

test('the gains give the levels', () => {
  for (const v of Object.keys(DRONES.prop.variants)) {
    const p = dronePlan(gadfly, v);
    for (const machine of [full, idle, { revs: 0 }, { revs: 2 }]) {
      const now = droneNow(p, machine);
      p.layers.forEach((layer, i) => {
        const { hz, gain, rms } = now[i];
        if (layer.kind === 'tone') near(gain * Math.sqrt(layer.harmonics.reduce((s, h) => s + h * h, 0) / 2), rms, 1e-12);
        else near(gain * through(hz, layer.q, p.sampleRate), rms, 1e-12);
      });
    }
  }
});

test('nothing sounds with the machine stopped or missing, and nothing is ever not a number', () => {
  const p = dronePlan(gadfly);
  for (const machine of [null, { revs: 0 }, { revs: 2 }, { revs: NaN }]) {
    for (const { hz, gain, rms } of droneNow(p, machine)) {
      assert.ok(Number.isFinite(hz), `hz is not a number: ${hz}`);
      assert.ok(Number.isFinite(gain) && gain >= 0, `gain is not a finite number: ${gain}`);
      assert.ok(Number.isFinite(rms) && rms >= 0, `rms is not a finite number: ${rms}`);
    }
  }
  for (const l of [...droneNow(p, null), ...droneNow(p, { revs: 0 })]) assert.equal(l.gain, 0);
});

test('the lines of a render', () => {
  const p = dronePlan(gadfly), lines = droneLines(p, full), now = droneNow(p, full);
  assert.equal(lines.length, 24);
  assert.ok(lines.some(l => l.hz === 160));
  assert.ok(lines.some(l => l.hz === 150));
  const tones = p.layers.filter(l => l.kind === 'tone');
  tones.forEach((layer, i) => {
    layer.harmonics.forEach((h, n) => {
      assert.deepEqual(lines[i * tones[i].harmonics.length + n], { hz: now[i].hz * (n + 1), amp: now[i].gain * h });
    });
  });
});

test('variants differ in what is loudest', () => {
  const [eng, prop] = droneNow(dronePlan(gadfly, 'putter'), full), [eng2, prop2] = droneNow(dronePlan(gadfly, 'drone'), full);
  assert.ok(eng.rms > prop.rms);
  assert.ok(prop2.rms > eng2.rms);
});

test('the card says it is synthesised', () => {
  assert.match(voiceLine(voiceFor(gadfly, [])), /^Voice: petrol engine and propeller, synthesised \("putter"\)/);
});
