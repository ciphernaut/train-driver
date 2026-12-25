#!/usr/bin/env node
// Checks that a drone render (tools/voice-render.sh <engine> drone, scratch/voices/<name>.wav) is
// the voice its plan (the .json beside it) says: at every line of the plan that stands on its own
// in the spectrum and is planned strong enough to be read over the wash of noise (a weaker line
// sinks into it), the level measured over the last two seconds must stand next to the strongest
// planned line as it was planned to, within 3 dB.
// Usage: node tools/check-drone.mjs <render.json>
// The page scales every render to a peak of 0.9, which moves every line alike: levels are compared
// only against one another. The loudness of the whole render is the `peak` the page recorded
// before that scaling, printed here. This is measurement, not listening: it can pin numbers, not
// say what they sound like.
import { readFileSync } from 'node:fs';

const path = process.argv[2];
if (!path) { console.error('usage: node tools/check-drone.mjs <render.json>'); process.exit(2); }
const plan = JSON.parse(readFileSync(path, 'utf8'));
if (plan.error) { console.error(String(plan.error)); process.exit(1); }
const { lines, peak } = plan;
if (!Array.isArray(lines) || !lines.length) { console.error('no lines in the plan'); process.exit(1); }

// The .wav beside the plan: 16-bit PCM, written by tools/voice-test.html.
const wav = readFileSync(path.replace(/\.json$/, '.wav'));
if (wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') {
  console.error('not a WAV file'); process.exit(1);
}
let bits = null, rate = null, data = null;
for (let at = 12; at + 8 <= wav.length;) {
  const tag = wav.toString('latin1', at, at + 4), size = wav.readUInt32LE(at + 4);
  if (tag === 'fmt ') { rate = wav.readUInt32LE(at + 12); bits = wav.readUInt16LE(at + 22); }
  if (tag === 'data') data = wav.subarray(at + 8, at + 8 + size);
  at += 8 + size + size % 2;
}
if (!data || bits !== 16) { console.error(`expected 16-bit PCM, found ${bits ?? 'no fmt chunk'}`); process.exit(1); }
const all = new Float32Array(data.length / 2);
for (let i = 0; i < all.length; i++) all[i] = data.readInt16LE(i * 2) / 32768;

// The last two seconds, alone in the spectrum with a Hann window: what the drone settled at.
const N = Math.min(all.length, Math.floor(2 * rate));
const x = all.subarray(all.length - N);
const window = new Float32Array(N);
for (let n = 0; n < N; n++) window[n] = 0.5 - 0.5 * Math.cos(2 * Math.PI * n / (N - 1));

// Goertzel's reckoning of the amplitude at `hz` (a Hann-windowed sinusoid of amplitude A at that
// frequency sums to A times a quarter of the window's length).
function amplitude(hz) {
  const K = 2 * Math.cos(2 * Math.PI * hz / rate);
  let s1 = 0, s2 = 0;
  for (let n = 0; n < N; n++) { const s0 = x[n] * window[n] + K * s1 - s2; s2 = s1; s1 = s0; }
  return 4 * Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - K * s1 * s2)) / N;
}

const strongest = lines.reduce((a, b) => b.amp > a.amp ? b : a);
const heard = lines.filter(l => 20 * Math.log10(l.amp / strongest.amp) >= -20
  && !lines.some(o => o !== l && Math.abs(o.hz - l.hz) < 3));
if (!heard.length) { console.error('no line of the plan stands on its own to be read'); process.exit(1); }
console.log(`${plan.engine} ${plan.part}${plan.variant ? `, variant ${plan.variant}` : ''}: peak ${peak} (before the page's 0.9 scaling), ${heard.length} of ${lines.length} lines readable`);
let worst = 0;
for (const l of heard) {
  const planned = 20 * Math.log10(l.amp / strongest.amp);
  const measured = 20 * Math.log10(amplitude(l.hz) / amplitude(strongest.hz));
  const off = Number.isFinite(measured) ? measured - planned : Infinity;
  worst = Math.max(worst, Math.abs(off));
  console.log(`  ${l.hz.toFixed(1).padStart(8)} Hz: planned ${planned.toFixed(1).padStart(6)} dB, measured ${Number.isFinite(measured) ? measured.toFixed(1).padStart(6) : '   -inf'} dB below the strongest (${off >= 0 ? '+' : ''}${Number.isFinite(off) ? off.toFixed(1) : 'off'} dB)`);
}
if (worst > 3) { console.error(`FAIL: a line stands ${worst.toFixed(1)} dB from its plan`); process.exit(1); }
console.log(`PASS: every readable line within ${worst.toFixed(1)} dB of its plan`);
