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
// What DRONES.prop should hold (src/voices.js), written out so the next wrong figure fails here.
const FIGURES = { putter: [0.80, 0.45, 0.40], drone: [0.45, 0.80, 0.40], rasp: [0.75, 0.35, 0.55] };
const SOFT = [1, 0.9, 0.8, 0.7, 0.55, 0.45, 0.35, 0.3, 0.22, 0.16, 0.12, 0.08];
const HARD = [1, 1, 0.95, 0.9, 0.85, 0.8, 0.7, 0.65, 0.6, 0.5, 0.45, 0.4];
const PROPELLER = [1, 0.8, 0.65, 0.5, 0.4, 0.32, 0.25, 0.2, 0.16, 0.12, 0.1, 0.08];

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

test('a drive is a string, not anything that names one', () => {
  // Object.hasOwn(DRONES, ['prop']) is true: the key is coerced. A drive that is not a string
  // has no continuous voice (src/drive.js drives it by pistons), wherever it is looked up.
  assert.equal(droneVariant(['prop'], 'rasp'), null);
  assert.equal(dronePlan({ ...gadfly, drive: ['prop'] }), null);
  assert.ok(!('drone' in voiceFor({ ...gadfly, drive: ['prop'] }, [twoCyl])));
  assert.deepEqual(droneNow({ ...dronePlan(gadfly), drive: ['prop'] }, { revs: 1 }), []);   // nor a plan made by hand
});

test("each variant's shares are its figures over the root of their sum of squares", () => {
  for (const [variant, figures] of Object.entries(FIGURES)) {
    const p = dronePlan(gadfly, variant), root = Math.hypot(...figures);
    assert.equal(p.variant, variant);
    p.layers.forEach((layer, i) => near(layer.share, figures[i] / root, 1e-12));
    assert.equal(p.layers[2].kind, 'noise'); assert.equal(p.layers[2].q, 0.7);        // the wash's band, as the plan has it
  }
});

test("rasp's engine layer takes the hard set of harmonics, and the other two the soft", () => {
  for (const v of ['putter', 'drone']) assert.deepEqual(dronePlan(gadfly, v).layers[0].harmonics, SOFT);
  assert.deepEqual(dronePlan(gadfly, 'rasp').layers[0].harmonics, HARD);
  for (const v of ['putter', 'drone', 'rasp']) assert.deepEqual(dronePlan(gadfly, v).layers[1].harmonics, PROPELLER);
});

test('each variant is quieter at idle revs (0.25) than at full', () => {
  for (const v of Object.keys(FIGURES)) {
    const p = dronePlan(gadfly, v), loud = m => Math.hypot(...droneNow(p, m).map(l => l.rms));
    assert.ok(loud(idle) < loud(full), `${v} is not quieter at idle`);
  }
});

test('droneNow with revs -1, undefined, NaN, 2 gives finite, non-negative hz and gains for every layer', () => {
  const p = dronePlan(gadfly);
  for (const revs of [-1, undefined, NaN, 2]) {
    for (const { hz, gain, rms } of droneNow(p, { revs })) {
      assert.ok(Number.isFinite(hz), `hz is not a finite number at revs ${revs}: ${hz}`);
      assert.ok(Number.isFinite(gain) && gain >= 0, `gain is not finite and non-negative at revs ${revs}: ${gain}`);
      assert.ok(Number.isFinite(rms) && rms >= 0, `rms is not finite and non-negative at revs ${revs}: ${rms}`);
    }
  }
});

test('at full revs every harmonic of every tone layer is below half the sample rate', () => {
  for (const v of Object.keys(FIGURES)) {
    const p = dronePlan(gadfly, v);
    assert.ok(droneLines(p, full).length > 0);
    for (const l of droneLines(p, full)) assert.ok(l.hz < p.sampleRate / 2, `${v}: ${l.hz} Hz is above Nyquist`);
  }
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

test('tyres hum softer than wheels rumble', () => {
  for (const v of [1, 10, 22, 39]) assert.ok(tyreHum(v).gain < wheelRumble(v).gain);
  assert.deepEqual(tyreHum(18), { gain: 0.2, hz: 286 });
  assert.equal(tyreHum(0).gain, 0);
  for (const v of [0, 1, 39, 90, 91, 1000]) assert.ok(tyreHum(v).gain <= 0.3, `the rolling gain passes 0.3 at ${v} m/s`);
});

test('the card says it is synthesised', () => {
  assert.match(voiceLine(voiceFor(gadfly, [])), /^Voice: petrol engine and propeller, synthesised \("putter"\)/);
});
