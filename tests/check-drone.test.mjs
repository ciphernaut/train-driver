// Tests for tools/check-drone.mjs: that the lines of a plan are measured within 3 dB of their
// plan, and that a drone sounding at a frequency the plan does not name fails the check. The
// WAVs are synthetic, written under scratch/ in the same 16-bit format tools/voice-test.html
// writes; the render's own tests are the three real variant renders.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const DIR = 'scratch/check-drone-test', RATE = 44100, SECS = 3;
mkdirSync(DIR, { recursive: true });

// A plan shaped like the trolley's: one strong line, others falling away from it, and a wash of
// noise in a band of its own. `tone` adds a narrow line at a frequency the plan does not name.
const plan = {
  engine: 'synthetic', name: 'Synthetic', part: 'drone', speed: 8, throttle: 0.7, secs: SECS,
  sampleRate: RATE, peak: 0.2432, variant: 'putter', revs: 0.7, draught: 0.7,
  lines: [
    { hz: 56, amp: 0.07694804270216515 }, { hz: 112, amp: 0.06925323843194864 },
    { hz: 168, amp: 0.06155843416173212 }, { hz: 224, amp: 0.05386362989151561 },
    { hz: 21, amp: 0.030866380875815155 }, { hz: 42, amp: 0.024693104700652127 },
    { hz: 63, amp: 0.020063147569279852 },
  ],
  bands: [{ hz: 990, q: 0.7 }],
  rhythm: { beatsPerTurn: 4, units: 1 },
};

const write = (name, signal, tonePlan = plan) => {
  const buf = Buffer.alloc(44 + signal.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + signal.length * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(signal.length * 2, 40);
  for (let i = 0; i < signal.length; i++) buf.writeInt16LE(Math.round(signal[i] * 32767), 44 + i * 2);
  writeFileSync(`${DIR}/${name}.wav`, buf);
  writeFileSync(`${DIR}/${name}.json`, JSON.stringify({ ...tonePlan, lines: tonePlan.lines.map(l => ({ ...l })) }));
};

const wavSignal = tone => {
  const signal = new Float32Array(RATE * SECS);
  let seed = 12345;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < signal.length; i++) {
    const t = i / RATE;
    let v = 0.004 * (rand() * 2 - 1);                                   // the wash, quiet
    for (const l of plan.lines) v += l.amp * Math.sin(2 * Math.PI * l.hz * t + 1);
    signal[i] = v + (tone ? tone.amp * Math.sin(2 * Math.PI * tone.hz * t) : 0);
  }
  return signal;
};

const check = json => execFileSync('node', ['tools/check-drone.mjs', json], { encoding: 'utf8' });
const fails = json => {
  try { check(json); return null; } catch (e) { return e; }
};

test('a render shaped as the plan passes', () => {
  write('shaped', wavSignal(null));
  const out = check(`${DIR}/shaped.json`);
  assert.match(out, /PASS: every readable line within [0-9.]+ dB of its plan, and nothing off the plan above them/);
});

test('a narrow tone at 5 kHz, planned nowhere, fails', () => {
  // louder than the strongest planned line, and outside the wash's band
  write('stray', wavSignal({ hz: 5000, amp: 0.09 }));
  const e = fails(`${DIR}/stray.json`);
  assert.ok(e, 'the check must fail');
  assert.match(String(e.stderr), /FAIL: a peak at 5000/);
});

test('silence fails', () => {
  write('silence', new Float32Array(RATE * SECS));
  const e = fails(`${DIR}/silence.json`);
  assert.ok(e, 'the check must fail');
  assert.match(String(e.stderr), /FAIL/);
});
