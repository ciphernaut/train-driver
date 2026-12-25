#!/usr/bin/env node
// Checks that a drone render (tools/voice-render.sh <engine> drone, scratch/voices/<name>.wav) is
// the voice its plan (the .json beside it) says, in two ways:
// 1. at every line of the plan that stands on its own in the spectrum and is planned strong
//    enough to be read over the wash of noise (a weaker line sinks into it), the level measured
//    over the last two seconds must stand next to the strongest planned line as it was planned
//    to, within 3 dB;
// 2. nothing narrow may stand above the plan: the strongest peak at a frequency the plan does
//    not explain — outside every planned line, and outside the wash's band, which explains
//    anything inside it — must not be stronger than the strongest planned line. A layer
//    sounding at the wrong frequency, or a stray oscillator, is caught this way.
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
const { lines, bands = [], peak } = plan;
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

// The strongest peak where no planned line is, and no wash of noise runs: found in an FFT of the
// same two seconds (zero-padded to a power of two, so a peak between Goertzel's pitches is not
// missed for standing in a gap of the scan).
const FN = 2 ** Math.ceil(Math.log2(N)), binHz = rate / FN, half = FN >> 1;
const re = new Float64Array(FN), im = new Float64Array(FN);
for (let n = 0; n < N; n++) re[n] = x[n] * window[n];
for (let i = 1, j = 0; i < FN; i++) {          // bit reversal
  let bit = half;
  for (; j & bit; bit >>= 1) j ^= bit;
  j |= bit;
  if (i < j) { const r = re[i]; re[i] = re[j]; re[j] = r; const m = im[i]; im[i] = im[j]; im[j] = m; }
}
for (let len = 2; len <= FN; len <<= 1) {
  const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang), halfLen = len >> 1;
  for (let i = 0; i < FN; i += len) {
    let cr = 1, ci = 0;
    for (let j = 0; j < halfLen; j++) {
      const ar = re[i + j], ai = im[i + j], br = re[i + j + halfLen], bi = im[i + j + halfLen];
      re[i + j] = ar + br * cr - bi * ci; im[i + j] = ai + br * ci + bi * cr;
      re[i + j + halfLen] = ar - br * cr + bi * ci; im[i + j + halfLen] = ai - br * ci - bi * cr;
      const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t;
    }
  }
}
const lowHz = Math.max(1, Math.min(...lines.map(l => l.hz)) / 2);   // below: window leakage, not a peak
const explained = hz => lines.some(l => Math.abs(l.hz - hz) < 4)    // a planned line (near enough to share energy)
  || bands.some(b => Math.abs(hz - b.hz) <= b.hz / b.q);            // the wash's band: noise explains it
let stray = 0, strayHz = 0;
for (let k = 2; k < half; k++) {
  const hz = k * binHz;
  if (hz <= lowHz || explained(hz)) continue;
  const a = re[k] * re[k] + im[k] * im[k];
  if (a > stray) { stray = a; strayHz = hz; }
}
stray = Math.sqrt(stray) / (N / 4);             // the same reckoning of amplitude as Goertzel's
const strongestMeasured = amplitude(strongest.hz);
console.log(`  strongest peak off the plan: ${Number.isFinite(stray) && stray > 0 ? `${strayHz.toFixed(1)} Hz at ${(20 * Math.log10(stray / strongestMeasured)).toFixed(1)} dB below the strongest planned line` : 'none'}`);
if (stray > strongestMeasured) {
  console.error(`FAIL: a peak at ${strayHz.toFixed(1)} Hz, planned nowhere, stands ${(-20 * Math.log10(strongestMeasured / stray)).toFixed(1)} dB above the strongest planned line`);
  process.exit(1);
}
console.log(`PASS: every readable line within ${worst.toFixed(1)} dB of its plan, and nothing off the plan above them`);
