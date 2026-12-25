// Tests for src/voices.js: continuous voices (drones). An engine driven by something other
// than pistons has tones and noise that follow its machine (src/drive.js) rather than beating
// with the wheels. ROSTER's one such engine is the propeller trolley, the Gadfly.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DRONES, droneVariant, plainRms, dronePlan, droneNow, droneLines, rodClank, tyreHum, voiceFor, voiceLine, wheelRumble } from '../src/voices.js';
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

test('the trolley\'s voice is to the last digit what it was', () => {
  // Everything on the old side is frozen here, apart from plainRms (pinned to the last digit in
  // its own test above): the trolley's variants and harmonics as literals, the level, the wash
  // band, and the levels and gain arithmetic as src/voices.js had them at e76f26c, the commit
  // before this drone was replanned. Nothing is read from the new plan, so a nudged figure or a
  // new dependence on a state the trolley does not have cannot follow the code along and pass.
  const oldLevel = 0.5 * plainRms(0, 0, 44100);
  const oldNow = (variant, machine) => {
    const figures = FIGURES[variant], root = Math.hypot(...figures), shares = figures.map(f => f / root);
    const revs = machine?.revs;
    const r = Number.isFinite(revs) ? Math.min(1, Math.max(0, revs)) : 0;
    const thrust = Math.min(1, Math.max(0, (r - 0.25) / 0.75));          // the frozen idle 0.25
    const harmonics = [variant === 'rasp' ? HARD : SOFT, PROPELLER];
    const levels = [
      { hz: Math.max(1, 80 * r), rms: oldLevel * shares[0] * Math.min(1, r / 0.25) * (0.35 + 0.65 * r) },
      { hz: Math.max(1, 30 * r), rms: oldLevel * shares[1] * r ** 2 },
      { hz: 500 + 700 * r, rms: oldLevel * shares[2] * thrust ** 1.5 },
    ];
    return levels.map((l, i) => ({ hz: l.hz, rms: l.rms, gain: i < 2
      ? l.rms / Math.sqrt(harmonics[i].reduce((sum, h) => sum + h * h, 0) / 2)
      : l.rms / through(l.hz, 0.7, 44100) }));
  };
  const oldLines = (variant, machine) => {
    const now = oldNow(variant, machine), harmonics = [variant === 'rasp' ? HARD : SOFT, PROPELLER], lines = [];
    harmonics.forEach((hs, i) => hs.forEach((h, n) => lines.push({ hz: now[i].hz * (n + 1), amp: now[i].gain * h })));
    return lines;
  };
  const revs = [0, 0.1, 0.25, 0.5, 0.8, 1, 2, -1, NaN];   // nothing said, the idle 0.25, full, and outside 0..1
  const draughts = [0, 0.15, 1, 2, -1, NaN];              // a state the trolley does not have
  for (const variant of Object.keys(FIGURES)) {
    const { clank, ...plan } = dronePlan(gadfly, variant);
    assert.equal(clank, 0);        // the one field the old plan had not: a prop variant knocks nothing
    const root = Math.hypot(...FIGURES[variant]);
    assert.deepStrictEqual(plan, {
      drive: 'prop', variant, label: 'petrol engine and propeller', beats: false,
      level: oldLevel, sampleRate: 44100,
      layers: [
        { name: 'engine', kind: 'tone', harmonics: variant === 'rasp' ? HARD : SOFT, share: FIGURES[variant][0] / root },
        { name: 'propeller', kind: 'tone', harmonics: PROPELLER, share: FIGURES[variant][1] / root },
        { name: 'wash', kind: 'noise', harmonics: undefined, type: 'bandpass', q: 0.7, share: FIGURES[variant][2] / root },
      ],
    });
    const p = dronePlan(gadfly, variant);
    for (const machine of [null, ...revs.flatMap(r => draughts.map(d => ({ revs: r, draught: d })))]) {
      assert.deepStrictEqual(droneNow(p, machine), oldNow(variant, machine));
      assert.deepStrictEqual(droneLines(p, machine), oldLines(variant, machine));
    }
  }
});

// --- the steam turbine, Spindle ------------------------------------------------------------
const spindle = { ...ROSTER['train-loco-turbine'], id: 'train-loco-turbine' };
const turbineFull = { revs: 1, steam: 1, draught: 1 };
const turbineRest = { revs: 0, steam: 0, draught: 0.15 };
const TURBINE_FIGURES = { whine: [0.80, 0.40, 0.45, 0.35, 0.30], rush: [0.40, 0.25, 0.70, 0.40, 0.55], sing: [0.50, 0.80, 0.35, 0.30, 0.30] };

// The turbine's five layers as the plan's table has them ("Spindle's voice"), each variant's
// clank, and an independent copy of the levels and gain arithmetic: a share, a floor, a band or
// a clank cannot drift without failing the pinned test below.
const TURBINE_CLANK = { whine: 1, rush: 0.5, sing: 0 };
const TURBINE_LAYERS = [
  { name: 'whine', kind: 'tone', harmonics: [1, 0.4, 0.15, 0.06] },
  { name: 'blades', kind: 'tone', harmonics: [1, 0.2, 0.05] },
  { name: 'roar', kind: 'noise', harmonics: undefined, type: 'bandpass', q: 0.8 },
  { name: 'hum', kind: 'tone', harmonics: [1, 0.5, 0.3, 0.15, 0.08] },
  { name: 'rush', kind: 'noise', harmonics: undefined, type: 'bandpass', q: 0.5 },
];
const turbineNow = (variant, machine) => {
  const figures = TURBINE_FIGURES[variant], root = Math.hypot(...figures), shares = figures.map(f => f / root);
  const level = 0.5 * plainRms(0, 0, 44100);
  const state = x => Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
  const r = state(machine?.revs), st = state(machine?.steam), d = state(machine?.draught);
  const levels = [
    { hz: Math.max(1, 1400 * r), rms: level * shares[0] * Math.min(1, r / 0.08) * (0.45 + 0.55 * st) },
    { hz: Math.max(1, 3100 * r), rms: level * shares[1] * r * (0.3 + 0.7 * st) },
    { hz: 350 + 450 * d, rms: level * shares[2] * d ** 1.5 },
    { hz: 55 + 35 * d, rms: level * shares[3] * (0.5 + 0.5 * d) },
    { hz: 2200 + 800 * st, rms: level * shares[4] * (0.25 + 0.75 * st) },
  ].map(l => machine ? l : { ...l, rms: 0 });      // a machine that is missing is silent
  return TURBINE_LAYERS.map((layer, i) => ({ ...levels[i], gain: layer.kind === 'tone'
    ? levels[i].rms / Math.sqrt(layer.harmonics.reduce((sum, h) => sum + h * h, 0) / 2)
    : levels[i].rms / through(levels[i].hz, layer.q, 44100) }));
};

test('the turbine\'s voice is pinned to the plan\'s table', () => {
  const rel = (got, want, what) => assert.ok(Math.abs(got - want) <= 1e-12 * Math.max(1, Math.abs(want)),
    `${what}: ${got} is not ${want}`);
  for (const variant of Object.keys(TURBINE_FIGURES)) {
    const p = dronePlan(spindle, variant), root = Math.hypot(...TURBINE_FIGURES[variant]);
    assert.equal(p.clank, TURBINE_CLANK[variant], variant);
    assert.deepStrictEqual(p.layers, TURBINE_LAYERS.map((l, i) => ({ ...l, share: TURBINE_FIGURES[variant][i] / root })));
    for (const revs of [0, 0.25, 1, 2, NaN]) for (const steam of [0, 0.15, 1, 2]) for (const draught of [0, 0.15, 1, -1]) {
      const machine = { revs, steam, draught }, want = turbineNow(variant, machine);
      droneNow(p, machine).forEach((l, i) => {
        rel(l.hz, want[i].hz, `${variant} {revs ${revs}, steam ${steam}, draught ${draught}} layer ${i} hz`);
        rel(l.rms, want[i].rms, `${variant} {revs ${revs}, steam ${steam}, draught ${draught}} layer ${i} rms`);
        rel(l.gain, want[i].gain, `${variant} {revs ${revs}, steam ${steam}, draught ${draught}} layer ${i} gain`);
      });
    }
    const silent = droneNow(p, null), hushed = turbineNow(variant, null);
    hushed.forEach((want, i) => {
      rel(silent[i].hz, want.hz, `${variant} no machine layer ${i} hz`);
      rel(silent[i].rms, want.rms, `${variant} no machine layer ${i} rms`);
      rel(silent[i].gain, want.gain, `${variant} no machine layer ${i} gain`);
    });
  }
  // With everything at 1 the whole is half one plain exhaust beat, every variant: reckoned by
  // the independent copy above, the way the trolley's test reckons it, not a pasted number.
  for (const variant of Object.keys(TURBINE_FIGURES))
    near(Math.hypot(...turbineNow(variant, turbineFull).map(l => l.rms)), 0.5 * plainRms(0, 0));
});

test('with everything at 1 every turbine variant is half as loud as a plain exhaust beat', () => {
  for (const v of Object.keys(TURBINE_FIGURES)) {
    const p = dronePlan(spindle, v);
    near(Math.hypot(...droneNow(p, turbineFull).map(l => l.rms)), 0.5 * plainRms(0, 0));
  }
});

test('the tones are where the machine puts them (Spindle)', () => {
  const [whine, blades, roar, hum, rush] = droneNow(dronePlan(spindle), turbineFull);
  near(whine.hz, 1400); near(blades.hz, 3100); near(roar.hz, 800); near(hum.hz, 90); near(rush.hz, 3000);
  const [w0, b0, r0, h0, s0] = droneNow(dronePlan(spindle), turbineRest);
  assert.equal(w0.gain, 0); assert.equal(b0.gain, 0); near(r0.hz, 417.5); near(h0.hz, 60.25);
  assert.ok(h0.gain > 0 && s0.gain > 0 && r0.gain > 0);        // at a stand it hums and breathes
});

test('the whine follows road speed and the roar the regulator', () => {
  const p = dronePlan(spindle), at = m => droneNow(p, { ...turbineRest, ...m });
  near(at({ revs: 0.5 })[0].hz, 700); assert.equal(at({ revs: 0.5 })[2].rms, at({})[2].rms);           // speed alone leaves the roar alone
  assert.ok(at({ draught: 1 })[2].rms > 10 * at({})[2].rms); assert.equal(at({ draught: 1 })[0].gain, 0);   // the regulator alone raises no whine
  assert.ok(at({ revs: 0.5, steam: 1 })[0].rms > at({ revs: 0.5 })[0].rms);                              // louder under steam
  assert.ok(at({ steam: 1 })[4].rms > 3 * at({})[4].rms);
});

test('a machine that is missing is silent, and nothing is ever not a number (Spindle)', () => {
  const p = dronePlan(spindle);
  for (const l of droneNow(p, null)) { assert.equal(l.gain, 0); assert.equal(l.rms, 0); assert.ok(Number.isFinite(l.hz)); }
  const zeroes = droneNow(p, {});
  assert.ok(zeroes[3].gain > 0 && zeroes[4].gain > 0);                     // an all-zero object keeps the hum and rush floors
  for (const machine of [{ revs: 2, steam: 2, draught: 2 }, { revs: -1, steam: -1, draught: -1 },
    { revs: NaN, steam: NaN, draught: NaN }, { revs: undefined, steam: undefined, draught: undefined }]) {
    for (const { hz, gain, rms } of droneNow(p, machine)) {
      assert.ok(Number.isFinite(hz) && hz >= 0, `hz is not a finite number: ${hz}`);
      assert.ok(Number.isFinite(gain) && gain >= 0, `gain is not finite and non-negative: ${gain}`);
      assert.ok(Number.isFinite(rms) && rms >= 0, `rms is not a finite number: ${rms}`);
    }
  }
});

test('variants differ in what is loudest (Spindle)', () => {
  const loudest = v => droneNow(dronePlan(spindle, v), turbineFull).reduce((a, l, i) => l.rms > a.l.rms ? { l, i } : a, { l: { rms: -1 }, i: -1 }).i;
  assert.equal(loudest('whine'), 0); assert.equal(loudest('rush'), 2); assert.equal(loudest('sing'), 1);
});

test('the lines of a render (Spindle)', () => {
  const p = dronePlan(spindle), lines = droneLines(p, turbineFull);
  assert.equal(lines.length, 4 + 3 + 5);
  for (const hz of [1400, 2800, 3100, 6200, 90, 180]) assert.ok(lines.some(l => l.hz === hz), `no line at ${hz} Hz`);
});

test('both turbine noise layers give their planned rms', () => {
  for (const v of Object.keys(TURBINE_FIGURES)) {
    const p = dronePlan(spindle, v);
    for (const machine of [turbineFull, turbineRest]) {
      const now = droneNow(p, machine);
      p.layers.forEach((layer, i) => {
        if (layer.kind !== 'noise') return;
        near(now[i].gain * through(now[i].hz, layer.q, p.sampleRate), now[i].rms, 1e-12);
      });
    }
  }
});

test('the variant that will play (Spindle)', () => {
  assert.equal(droneVariant('turbine', 'rush'), 'rush');
  for (const bad of ['gone', '', undefined, null, 7, 'constructor', 'putter']) assert.equal(droneVariant('turbine', bad), 'whine');
});

test('the rod clank is a dull knock at low speed only', () => {
  assert.equal(rodClank(0), null); assert.equal(rodClank(0.2), null); assert.equal(rodClank(9), null); assert.equal(rodClank(40), null);
  assert.deepEqual(rodClank(1), { freq: 700, q: 4, decay: 0.09, gain: 0.25 }); near(rodClank(5.5).gain, 0.125);
  assert.deepEqual(rodClank(-3), rodClank(3));   // running backwards clanks too
  assert.equal(rodClank(NaN), null);
  assert.equal(dronePlan(spindle).clank, 1); assert.equal(dronePlan(spindle, 'sing').clank, 0); assert.equal(dronePlan(gadfly).clank, 0);
});

test('the card says it is synthesised (Spindle)', () => {
  assert.match(voiceLine(voiceFor(spindle, [])), /^Voice: steam turbine and fans, synthesised \("whine"\)/);
});
