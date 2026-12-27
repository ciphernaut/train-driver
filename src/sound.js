// Sound, made from scratch with Web Audio: no recordings, so nothing to license.
// Each train has its own voice (exhaust beats in time with its driving wheels, a hiss when it
// stands, wheels on rail joints, a rumble that grows with speed, brakes, a whistle) heard from
// where the camera is: quieter with distance, and to the left or right.
// What an engine's exhaust, whistle and hiss sound like comes from src/voices.js: the voice of
// its real class (or the nearest one measured, voices/README.md), or else the plain voice.
// The browser only lets sound start after the player has clicked, tapped or pressed a key.
import * as THREE from 'three';
import { settings, voiceChoice } from './settings.js';
import { hash, voiceFor, exhaustBursts, whistlePlan, hissPlan, crossedAt, gallop, wheelRumble, droneNow, droneVariant, tyreHum, rodClank } from './voices.js';

const JOINT_M = 18;           // rail length: wheels knock at every joint
const SOUND_SPEED = 340;      // m/s, for the Doppler shift as a train comes past

// --- LISTENING SPIKE (throwaway): ?try=... ---------------------------------------------------
// Whistles for the other engines, each measured from a recording of a real whistle of the kind
// its class would carry, to be heard against the whistle the engine has now. ?try=1 shows a
// panel of tick boxes (?try=cinder,belle-p8 starts with those ticked); each changes only its own
// engine. Where the measurements came from is in scratch/research/sounds/ and will go into
// catalogue entries for whichever are kept. Without ?try nothing changes.
const TRIES = [
  ['cinder', 'Cinder: Hunslet Austerity "Lord Phil" (its own class)', ['train-loco-saddle'], {
    partials: [{ hz: 431.3, level: 1 }, { hz: 867.6, level: 0.15 }, { hz: 1292.9, level: 0.18 }],
    openS: 0.176, riseCents: 124, riseS: 0.254, breathLevel: 0.29 }],          // Freesound 203435, 73.3-74.32 s, above 350 Hz
  ['belle-p8', 'Ashby Belle, Harrow Vale: Prussian P 8 No. 38 2267', ['train-loco-pacific', 'train-br01'], {
    partials: [{ hz: 833.8, level: 1 }, { hz: 1661.3, level: 0.13 }, { hz: 2489.3, level: 0.67 }, { hz: 3337.3, level: 0.16 }, { hz: 4974.3, level: 0.17 }],
    openS: 0.483, riseCents: 314, riseS: 0.864, breathLevel: 0.43 }],          // Commons WWS SteamWhistle.ogg, 0.2-3.9 s
  ['belle-harz', 'Ashby Belle, Harrow Vale: a Harz narrow-gauge engine (deeper)', ['train-loco-pacific', 'train-br01'], {
    partials: [{ hz: 394.2, level: 1 }, { hz: 787.6, level: 0.4 }, { hz: 1181.5, level: 0.86 }, { hz: 1574.4, level: 0.26 }],
    openS: 0.094, riseCents: 134, riseS: 1.03, breathLevel: 0.24 }],           // Freesound 831916, 1.0-5.5 s
  ['mammoth', 'Millbrook Mammoth: LMS 3F "Jinty" No. 47406 (Midland whistle)', ['train-loco-garratt'], {
    partials: [{ hz: 845.3, level: 1 }],
    openS: 0.276, riseCents: 320, riseS: 0.47, breathLevel: 0.36 }],           // Freesound 317351, 341.0-343.6 s, above 400 Hz
  ['marten', 'Red Marten: a Russian three-note chime (engine not named)', ['train-loco-soviet'], {
    partials: [{ hz: 387.6, level: 0.5 }, { hz: 483.4, level: 1 }, { hz: 603.8, level: 0.5 }],
    breathLevel: 0.4 }],                                                       // Commons Parovoz sound.ogg; it begins mid-blast, so the opening is the plain whistle's
];
const EITHER = [['belle-p8', 'belle-harz']];      // two for one engine: ticking one unticks the other
/** The whistle ids `?try=` asks to hear, or null when it asks for none: an entry without a colon
 *  is a whistle id for this box, one with a colon (`<drive>:<variant>`) a continuous voice's
 *  variant for this visit (read by src/settings.js), which this box leaves alone. */
export function tryWhistles(asked) {
  if (typeof asked !== 'string') return null;      // no ?try= at all: nothing to try
  const ids = asked.split(',').filter(id => id && !id.includes(':'));
  return ids.length || asked === '' ? ids : null;  // only drive:variant entries: not this box's
}
function tryPanel() {
  if (typeof location === 'undefined' || typeof document === 'undefined') return null;
  const ids = tryWhistles(new URLSearchParams(location.search).get('try'));
  if (ids === null) return null;
  const on = new Set(ids), state = {}, ticks = {};
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:50;padding:10px 12px;border-radius:8px;'
    + 'background:rgba(20,26,24,.85);color:#fff;font:13px/1.6 system-ui,sans-serif;max-width:300px';
  box.innerHTML = '<b>Listening test: whistles</b>';
  for (const [id, label] of TRIES) {
    state[id] = on.has(id);
    const row = document.createElement('label'), tick = ticks[id] = document.createElement('input');
    row.style.cssText = 'display:block;cursor:pointer;margin-top:4px';
    tick.type = 'checkbox'; tick.checked = state[id]; tick.style.marginRight = '6px';
    tick.addEventListener('change', () => {
      state[id] = tick.checked; tick.blur();
      for (const pair of EITHER) if (tick.checked && pair.includes(id)) for (const other of pair) if (other !== id) { state[other] = false; ticks[other].checked = false; }
    });
    row.append(tick, label); box.append(row);
  }
  const add = () => document.body.append(box);
  if (document.body) add(); else addEventListener('DOMContentLoaded', add);
  return state;
}

export class Sound {
  /**
   * `ctx`: an audio context to play into, in place of the browser's own (an OfflineAudioContext,
   * for tools/voice-test.html). `solo`: sound only one part of each engine's voice ('exhaust',
   * 'whistle' or 'hiss'), at full level whatever the distance, so that it can be measured.
   */
  constructor({ ctx = null, solo = null } = {}) {
    this.on = true;           // the player's choice; nothing is heard until start() has run
    this.given = ctx; this.solo = solo;
    this.catalogue = [];      // measured voices (voices/), see setCatalogue
    this.ctx = null;
    this.voices = new Map();  // train -> its nodes and running state
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion();
    this.trying = tryPanel() || {};   // listening spike, see TRIES
  }

  /** Begin (call from a click, tap or key press). Safe to call again. */
  start() {
    if (this.ctx) { if (!this.given && this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const Ctx = this.given ? null : window.AudioContext || window.webkitAudioContext;
    if (!Ctx && !this.given) return;
    const ctx = this.ctx = this.given || new Ctx();
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? 0.8 : 0;
    // A gentle limiter, so several trains and a crash together do not clip.
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = 0.004; squash.release.value = 0.2;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    // (Left out when rendering to be measured: it would change the very levels being measured.)
    (this.given ? this.master : this.master.connect(squash)).connect(this.meter).connect(ctx.destination);
    // Two seconds of white noise, the raw material for steam, wheels and wreckage.
    const n = ctx.sampleRate * 2, buf = this.noise = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
    let seed = 22222;
    for (let i = 0; i < n; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = seed / 2147483648 - 1; }
  }

  /** Tell the sound where the lakes and forests are ({ cx, cz, r } each), for water and birdsong. */
  setCountry({ lakes = [], forests = [], plant = [] } = {}) { this.lakes = lakes; this.forests = forests; this.plant = plant; }

  /** The country round the camera: wind, birds in and near a wood (nowhere else), water lapping and ducks by a lake. Levels are the player's (src/settings.js). */
  _ambient(dt, camera) {
    const ctx = this.ctx, now = ctx.currentTime, p = camera.position;
    const a = this.amb ||= {
      wind: this._stream(this.master, 420, 0.4, 'lowpass'), water: this._stream(this.master, 1500, 0.7, 'bandpass'),
      bird: 1.5, duck: 4, t: 0,
    };
    a.t += dt;
    // Wind comes and goes, and there is more of it high up.
    const gust = 0.5 + 0.3 * Math.sin(a.t * 0.23) + 0.2 * Math.sin(a.t * 0.71 + 1.3);
    a.wind.gain.gain.setTargetAtTime((0.02 + 0.03 * Math.min(1, Math.max(0, p.y - 10) / 80)) * gust * settings.sndWind, now, 0.5);
    a.wind.filter.frequency.setTargetAtTime(300 + 260 * gust, now, 0.5);
    const near = (list, reach) => {                 // 1 inside a patch, falling to 0 `reach` metres outside it
      let best = 0;
      for (const o of list || []) best = Math.max(best, 1 - Math.max(0, Math.hypot(p.x - o.cx, p.z - o.cz) - o.r) / reach);
      return Math.max(0, best);
    };
    const low = 1 - Math.min(1, Math.max(0, p.y - 25) / 60);      // neither is heard from high in the air
    const byWater = near(this.lakes, 60) * low, inWoods = near(this.forests, 100) * low;
    a.water.gain.gain.setTargetAtTime(0.05 * byWater * (0.7 + 0.3 * Math.sin(a.t * 1.9)) * settings.sndWater, now, 0.3);
    // Ducks on the water: a run of quacks now and then, each a little quieter and lower than the last.
    // (Invented: a buzzing note falling in pitch through a nasal band. Nobody has heard it yet.)
    a.duck -= dt * byWater;
    if (a.duck <= 0) {
      a.duck = 3 + Math.random() * 9;
      const level = (0.03 + 0.03 * Math.random()) * byWater * settings.sndWater;
      if (level > 0.001) {
        const out = ctx.createGain(), pan = ctx.createStereoPanner(), nose = ctx.createBiquadFilter();
        out.gain.value = level; pan.pan.value = Math.random() * 1.6 - 0.8;
        nose.type = 'bandpass'; nose.frequency.value = 1150 + 500 * Math.random(); nose.Q.value = 2.5;
        nose.connect(out).connect(pan).connect(this.master);
        const pitch = 360 + 140 * Math.random(), quacks = 2 + Math.floor(Math.random() * 5), every = 0.17 + 0.07 * Math.random();
        for (let i = 0; i < quacks; i++) {
          const t = now + i * every, osc = ctx.createOscillator(), g = ctx.createGain(), f = pitch * (1 - 0.03 * i);
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(f * 1.12, t);
          osc.frequency.exponentialRampToValueAtTime(f * 0.86, t + every * 0.7);
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(1 - 0.12 * i, t + 0.015);
          g.gain.exponentialRampToValueAtTime(0.001, t + every * 0.75);
          osc.connect(g).connect(nose);
          osc.start(t); osc.stop(t + every);
        }
      }
    }
    this._works(dt, near, a);
    // Birds, in and near a wood and nowhere else: a phrase of a few quick notes now and then,
    // each bird with its own pitch and turn of phrase.
    a.bird -= dt * 1.5 * inWoods;
    if (a.bird > 0 || !(inWoods * settings.sndBirds > 0.01)) return;
    a.bird = 0.5 + Math.random() * 3.5;
    const out = ctx.createGain(), pan = ctx.createStereoPanner();
    out.gain.value = (0.02 + 0.035 * Math.random()) * Math.min(1, inWoods * 1.5) * settings.sndBirds; pan.pan.value = Math.random() * 1.6 - 0.8;
    out.connect(pan).connect(this.master);
    const base = 2300 + 2600 * Math.random(), notes = 2 + Math.floor(Math.random() * 5), step = 0.07 + 0.09 * Math.random(), bend = Math.random() < 0.5 ? 1.25 : 0.8;
    for (let i = 0; i < notes; i++) {
      const t = now + i * step * 1.3, osc = ctx.createOscillator(), g = ctx.createGain(), f = base * (1 + 0.12 * Math.sin(i * 2.1));
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * bend, t + step);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(1, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t + step);
      osc.connect(g).connect(out);
      osc.start(t); osc.stop(t + step + 0.02);
    }
  }

  toggle() {
    this.on = !this.on;
    this.start();
    if (this.ctx) this.master.gain.setTargetAtTime(this.on ? 0.8 : 0, this.ctx.currentTime, 0.05);
    return this.on;
  }

  /** How loud the output is right now, 0..1 (root mean square). For tests and a level light. */
  level() {
    if (!this.ctx) return 0;
    const a = this._buf ||= new Float32Array(this.meter.fftSize);
    this.meter.getFloatTimeDomainData(a);
    let sum = 0;
    for (const x of a) sum += x * x;
    return Math.sqrt(sum / a.length);
  }

  // --- building blocks ---------------------------------------------------------
  /** A burst of filtered noise: the stuff of a chuff, a knock or a crash. */
  _burst(to, { freq, q = 1, type = 'bandpass', gain, attack = 0.004, decay, tau, at = 0, pitch = 1 }) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = this.noise;
    filter.type = type; filter.frequency.value = freq * pitch; filter.Q.value = q;
    src.playbackRate.value = pitch;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    // It dies away either to nothing in `decay` seconds, or (a measured voice) by the time constant `tau`.
    if (tau) env.gain.setTargetAtTime(0, t + attack, tau);
    else env.gain.exponentialRampToValueAtTime(0.0005, t + attack + decay);
    src.connect(filter).connect(env).connect(to);
    src.start(t, Math.random() * 1.5);
    src.stop(t + attack + (tau ? 7 * tau : decay + 0.05));
  }

  /** Noise that runs for as long as the voice lives, with a gain the caller steers. */
  /**
   * A works' plant (the scene says what each sounds like: `sound` on a `packs` entry): a furnace's
   * roar (`roar`: low noise that breathes, and a little of the blast's hiss), a mill's clatter
   * (`clatter`: now and then a thud, a ring of struck metal and a rumble of rolls) and a power
   * station's hum (`hum`: 100 and 200 Hz). All invented, and heard by nobody yet: the level is
   * the player's (`sndWorks`). `near` is _ambient's; it is heard from the air too.
   */
  _works(dt, near, a) {
    if (!this.plant?.length) return;
    const ctx = this.ctx, now = ctx.currentTime, level = settings.sndWorks;
    const by = kind => near(this.plant.filter(o => o.sound === kind), kind === 'hum' ? 160 : 260) ** 2;
    const w = a.works ||= { roar: this._stream(this.master, 130, 0.5, 'lowpass'), blast: this._stream(this.master, 700, 0.4, 'bandpass'), hum: null, clang: 2 };
    const roar = by('roar'), hum = by('hum'), clatter = by('clatter');
    w.roar.gain.gain.setTargetAtTime(0.3 * roar * (0.8 + 0.2 * Math.sin(a.t * 0.37) * Math.sin(a.t * 0.11)) * level, now, 0.4);
    w.blast.gain.gain.setTargetAtTime(0.012 * roar * (0.7 + 0.3 * Math.sin(a.t * 0.9)) * level, now, 0.4);
    if (!w.hum && hum * level > 0.001) {
      w.hum = ctx.createGain(); w.hum.gain.value = 0; w.hum.connect(this.master);
      for (const [f, g] of [[100, 1], [200, 0.45], [300, 0.12]]) { const o = ctx.createOscillator(), k = ctx.createGain(); o.frequency.value = f; k.gain.value = g; o.connect(k).connect(w.hum); o.start(); }
    }
    w.hum?.gain.setTargetAtTime(0.02 * hum * level, now, 0.4);
    w.clang -= dt;
    if (w.clang > 0) return;
    w.clang = 2.5 + Math.random() * 6;
    if (!(clatter * level > 0.01)) return;
    const hit = (type, freq, q, peak, attack, decay, at) => {
      const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = now + at;
      src.buffer = this.noise; src.loop = true;
      f.type = type; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak * clatter * level, t + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
      src.connect(f).connect(g).connect(this.master);
      src.start(t, Math.random()); src.stop(t + attack + decay + 0.05);
    };
    hit('lowpass', 110, 0.7, 0.8, 0.01, 0.35, 0);                                   // the bar meets the rolls
    hit('bandpass', 1500 + 900 * Math.random(), 14, 0.4, 0.004, 0.7, 0.02);        // and rings
    hit('bandpass', 320, 0.8, 0.2, 0.5, 1.8, 0.1);                                 // the rolls take it
  }

  _stream(to, freq, q, type) {
    const ctx = this.ctx, src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = this.noise; src.loop = true;
    filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(to);
    src.start(0, Math.random() * 1.5);
    return { gain, filter, src };
  }

  _voice(train) {
    let v = this.voices.get(train);
    if (v) return v;
    const ctx = this.ctx, bus = ctx.createGain(), pan = ctx.createStereoPanner();
    bus.gain.value = this.solo ? 1 : 0;
    bus.connect(pan).connect(this.master);
    const lead = train.lead.userData, kind = hash(train.name);
    const steam = (lead.exhausts || []).some(e => e.type !== 'diesel');
    v = {
      bus, pan, steam, kind,
      big: THREE.MathUtils.clamp((lead.length - 10) / 20, 0, 1),     // a longer engine has a deeper voice
      hiss: this._stream(bus, 5200, 0.6, 'highpass'),
      rumble: this._stream(bus, 110, 0.7, 'lowpass'),
      squeal: null, beats: [], angles: [], joint: 0, speed: 0, dwell: 0, wrecked: false, s: train.s,
      far: null, pitch: 1, tones: new Set(), drone: null,      // distance last frame, Doppler factor, oscillators sounding now, the drone's nodes
    };
    this._fit(v, train);
    this.voices.set(train, v);
    return v;
  }

  /** Choose a train's voice from the catalogue (src/voices.js) and tune its hiss to it, and
   *  build the nodes of a continuous voice (a drone): called again when the player changes its
   *  variant, which first stops and clears away what was there. */
  _fit(v, train) {
    v.voice = voiceFor(train.engine ?? null, this.catalogue, {
      variant: voiceChoice(train.engine?.drive), big: v.big, kind: v.kind, sampleRate: this.ctx.sampleRate,
    });
    const h = hissPlan(v.voice);
    v.hiss.filter.type = h.type; v.hiss.filter.frequency.value = h.freq; v.hiss.filter.Q.value = h.q;
    if (v.drone) for (const layer of v.drone.layers) {
      const nodes = layer.kind === 'tone' ? [layer.osc, layer.gain] : [layer.stream.src, layer.stream.filter, layer.stream.gain];
      if (layer.kind === 'tone') v.tones.delete(layer.osc);          // it no longer carries the Doppler shift
      for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } n.disconnect(); }
    }
    v.drone = null;
    v.clank = undefined;              // a refit forgets the rods' half-turn: nothing false sounds after it
    const plan = v.voice.drone;
    if (!plan) return;
    const layers = plan.layers.map(layer => layer.kind === 'tone'
      ? (() => {   // the harmonics of the tone, in the imaginary part of an unnormalised wave
        const osc = this.ctx.createOscillator();
        const real = new Float32Array(layer.harmonics.length + 1), imag = new Float32Array(layer.harmonics.length + 1);
        layer.harmonics.forEach((level, i) => { imag[i + 1] = level; });
        osc.setPeriodicWave(this.ctx.createPeriodicWave(real, imag, { disableNormalization: true }));
        const gain = this.ctx.createGain();
        gain.gain.value = 0;
        osc.connect(gain).connect(v.bus);
        osc.start();
        v.tones.add(osc);           // so the Doppler shift reaches it
        return { kind: 'tone', osc, gain };
      })()
      : { kind: 'noise', stream: this._stream(v.bus, 1000, layer.q, layer.type) });
    v.drone = { plan, layers };
  }

  /** The measured voices to choose from (loadVoices in src/voices.js). Trains already sounding are fitted again. */
  setCatalogue(entries) {
    this.catalogue = entries || [];
    for (const [train, v] of this.voices) this._fit(v, train);
  }

  // --- things that happen --------------------------------------------------------
  /** Blow a train's whistle for `secs`. Each engine has its own: measured, or a chord that is lower for a big engine. */
  whistle(train, secs = 1.3) {
    if (!this.ctx || (this.solo && this.solo !== 'whistle')) return;
    const ctx = this.ctx, v = this._voice(train), t = ctx.currentTime, out = ctx.createGain();
    const tried = TRIES.find(([id, , engines]) => this.trying[id] && engines.includes(v.voice.id));          // listening spike
    const w = whistlePlan(tried ? { ...v.voice, whistle: tried[3] } : v.voice, { big: v.big, kind: v.kind, sampleRate: ctx.sampleRate });
    if (tried) secs = Math.max(secs, w.riseS + 0.9);          // a whistle that climbs slowly is held long enough to arrive
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(w.level, t + w.rampS);
    out.gain.setValueAtTime(w.level, t + secs);
    out.gain.linearRampToValueAtTime(0, t + secs + 0.28);
    out.connect(v.bus);
    // The bells of a chime whistle; steam pressure makes the pitch climb as it opens and sag as it shuts.
    for (const { hz, level } of w.partials) {
      const osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = w.wave;
      osc.frequency.setValueAtTime(hz * 2 ** (-w.riseCents / 1200), t);
      osc.frequency.exponentialRampToValueAtTime(hz, t + w.riseS);
      osc.frequency.setValueAtTime(hz, t + secs);
      osc.frequency.exponentialRampToValueAtTime(hz * 2 ** (-w.sagCents / 1200), t + secs + 0.28);
      g.gain.value = level;
      osc.detune.value = 1200 * Math.log2(v.pitch);
      osc.connect(g).connect(out);
      osc.start(t); osc.stop(t + secs + 0.35);
      v.tones.add(osc);
      osc.onended = () => v.tones.delete(osc);
    }
    // The breath of steam through it.
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; src.loop = true; band.type = 'bandpass'; band.frequency.value = w.breath.hz; band.Q.value = w.breath.q; g.gain.value = w.breath.level;
    src.connect(band).connect(g).connect(out);
    src.start(t, Math.random()); src.stop(t + secs + 0.35);
  }

  /** A lever going over, or anything else that goes clunk, at a place in the world. */
  clunk(pos) {
    if (!this.ctx) return;
    const to = this._at(pos);
    this._burst(to, { freq: 240, q: 2, gain: 0.7, decay: 0.09 });
    this._burst(to, { freq: 1900, q: 6, gain: 0.25, decay: 0.05, at: 0.012 });
  }

  /** The breakdown crane's rocket lit: a bang, and a roar that dies away over the burn (invented; heard by nobody yet). */
  rocket(pos) {
    if (!this.ctx) return;
    const to = this._at(pos);
    this._burst(to, { freq: 90, type: 'lowpass', gain: 1.8, decay: 0.5 });
    this._burst(to, { freq: 420, q: 0.4, gain: 0.9, attack: 0.15, decay: 7 });
    this._burst(to, { freq: 2600, q: 0.5, type: 'highpass', gain: 0.25, attack: 0.3, decay: 5 });
  }

  /** A one-shot bus placed in the world (quieter with distance), for sounds that belong to no train. */
  _at(pos) {
    const ctx = this.ctx, g = ctx.createGain(), pan = ctx.createStereoPanner();
    const { gain, side } = this._hear(pos);
    g.gain.value = gain; pan.pan.value = side;
    g.connect(pan).connect(this.master);
    return g;
  }

  _hear(pos) {
    if (!this.camera) return { gain: 1, side: 0 };
    const rel = this._v.copy(pos).sub(this.camera.position), d = rel.length();
    rel.applyQuaternion(this._q.copy(this.camera.quaternion).invert());
    return { gain: 1 / (1 + (d / 45) ** 2), side: d > 1 ? THREE.MathUtils.clamp(rel.x / d, -1, 1) * 0.8 : 0 };
  }

  _crash(v, speed) {
    const hard = THREE.MathUtils.clamp(speed / 30, 0.3, 1);
    this._burst(v.bus, { freq: 900, q: 0.3, gain: 1.6 * hard, decay: 1.6, attack: 0.01 });           // the roar of it
    this._burst(v.bus, { freq: 70, type: 'lowpass', gain: 2.2 * hard, decay: 0.7 });                 // the ground taking it
    for (let i = 0; i < 9; i++) {                                                                     // iron on iron
      this._burst(v.bus, { freq: 700 + 2600 * Math.random(), q: 18, gain: 0.7 * hard, decay: 0.12 + 0.3 * Math.random(), at: 0.05 + i * 0.16 * (0.6 + Math.random()) });
    }
    this._burst(v.bus, { freq: 3800, q: 0.8, type: 'highpass', gain: 0.5, decay: 3.5, attack: 0.3, at: 0.6 });   // steam escaping
  }

  // --- every frame ---------------------------------------------------------------
  update(dt, trains, camera) {
    this.camera = camera;
    if (!this.ctx || (!this.given && this.ctx.state !== 'running') || dt <= 0) return;
    const now = this.ctx.currentTime, solo = this.solo, only = part => !solo || solo === part;
    if (!solo) this._ambient(dt, camera);
    for (const train of trains) {
      const v = this._voice(train), lead = train.lead, u = lead.userData;
      const { gain, side } = solo ? { gain: 1, side: 0 } : this._hear(lead.position);
      // Doppler: the pitch rises while the train and the listener close, and falls as they part.
      // A jump in distance is the camera being moved, not motion, and is ignored.
      const far = this._v.copy(lead.position).distanceTo(camera.position);
      const closing = v.far === null || Math.abs(far - v.far) > 60 * dt + 2 ? 0 : (v.far - far) / dt;
      v.far = far;
      const want = solo ? 1 : THREE.MathUtils.clamp(SOUND_SPEED / (SOUND_SPEED - closing), 0.8, 1.25);
      v.pitch += (want - v.pitch) * Math.min(1, dt * 6);
      const cents = 1200 * Math.log2(v.pitch);
      for (const osc of v.tones) osc.detune.setTargetAtTime(cents, now, 0.05);
      for (const s of [v.hiss, v.rumble, ...(v.drone?.layers || []).filter(l => l.kind === 'noise').map(l => l.stream)]) s.src.playbackRate.setTargetAtTime(v.pitch, now, 0.05);
      v.bus.gain.setTargetAtTime(gain * (solo ? 1 : settings.sndEngine), now, 0.08);   // (a render for measuring is not turned down)
      v.pan.pan.setTargetAtTime(side, now, 0.08);
      const speed = Math.abs(train.speed), wreck = !!train.derailed;
      const working = (train.throttle > 0.05 ? 0.45 + 0.55 * train.throttle : 0.18) * (train.overdrive && !train.auto ? 1.6 : 1);   // hard at work, or drifting

      // Off the rails: one crash, then the grinding while it still slides.
      if (wreck && !v.wrecked && !solo) this._crash(v, Math.abs(train.derailed.v));
      v.wrecked = wreck;
      const sliding = wreck ? Math.abs(train.derailed.v) : 0;

      // A continuous voice (a drone, src/voices.js): the variant the player has chosen is what
      // plays (resolved: a name that names nothing is the default, which may be what is already
      // playing, so nothing is rebuilt), and its layers follow the machine, not the wheels.
      if (v.drone && droneVariant(v.drone.plan.drive, voiceChoice(v.drone.plan.drive)) !== v.drone.plan.variant) this._fit(v, train);
      if (v.drone) {
        const drone = droneNow(v.drone.plan, wreck ? null : train.machine, !!train.safetyOpen);
        const soloed = this.solo && this.solo !== 'drone' ? 0 : 1;   // a solo'd part has the drone to itself, and only it
        v.drone.layers.forEach((layer, i) => {
          if (layer.kind === 'tone') {
            layer.osc.frequency.setTargetAtTime(drone[i].hz, now, 0.05);
            layer.gain.gain.setTargetAtTime(drone[i].gain * soloed, now, 0.08);
          } else {
            layer.stream.filter.frequency.setTargetAtTime(drone[i].hz, now, 0.05);
            layer.stream.gain.gain.setTargetAtTime(drone[i].gain * soloed, now, 0.08);
          }
        });
      }

      // Exhaust: beats in time with the driving wheels (four to a turn for two cylinders, six for
      // three), sharp when working and soft when drifting. A Garratt's two engine units beat
      // each for itself, and since no two sets of wheels are quite alike or grip quite alike,
      // the second turns a shade faster in the reckoning: they drift in and out of step.
      const drivers = [...new Set((u.rods || []).map(r => r.wheel))];
      if (!drivers.length && u.wheels?.[0]) drivers.push(u.wheels[0]);
      if (v.steam && drivers.length && !wreck && only('exhaust') && v.voice.drone?.beats !== false) {
        const { beatsPerTurn, units } = v.voice.rhythm, step = 2 * Math.PI / beatsPerTurn;
        for (let k = 0; k < units; k++) {
          const wheel = drivers[k] || drivers[0];
          const angle = wheel.angle * (1 + 0.012 * k) + 0.9 * k, beat = Math.floor(angle / step);
          if (v.beats[k] !== undefined && beat !== v.beats[k] && speed > 0.25) {
            const rate = speed / (wheel.radius * step);                        // beats a second
            const share = working * (units > 1 ? 0.75 : 1);                    // each unit does part of the work
            const at = crossedAt(v.angles[k], angle, step) * Math.min(dt, 0.05);   // when in the frame it fell, so the rhythm is even
            const { strength, lateS } = gallop(v.voice.rhythm, beat, rate);    // at speed the beats of a turn are unequal
            for (const b of exhaustBursts(v.voice, { rate, working: share, beat, big: v.big, kind: v.kind })) this._burst(v.bus, { ...b, gain: b.gain * strength, at: at + lateS, pitch: v.pitch });
          }
          v.beats[k] = beat; v.angles[k] = angle;
        }
      }
      // Standing in steam: a hiss, and it sighs louder for a moment after stopping.
      v.hiss.gain.gain.setTargetAtTime(!only('hiss') ? 0 : v.steam && !wreck ? 0.05 * (this.solo ? 1 : settings.sndHiss) + 0.12 * Math.max(0, 1 - speed / 2) : wreck ? 0.2 : 0, now, 0.3);

      // Wheels: a rumble that grows with speed, and a knock at every rail joint from each bogie.
      // A vehicle on tyres (its manifest says train.tyres, src/voices.js) hums instead, on a hard
      // road: there are no rails under it, so there are no joints to knock on.
      const onTyres = !!train.tyres;
      const rumble = onTyres ? tyreHum(speed, sliding) : wheelRumble(speed, sliding);
      v.rumble.gain.gain.setTargetAtTime(solo ? 0 : rumble.gain, now, 0.15);
      v.rumble.filter.frequency.setTargetAtTime(rumble.hz, now, 0.15);
      if (!wreck && speed > 0.5 && !solo && !onTyres) {
        v.joint += Math.abs(train.s - v.s);
        if (v.joint > JOINT_M) {
          v.joint -= JOINT_M;
          const gap = 2.4 / speed;                                            // a bogie's two axles
          for (const at of [0, gap]) this._burst(v.bus, { pitch: v.pitch, freq: 170, q: 1.4, gain: Math.min(0.9, 0.25 + speed / 30), decay: 0.07, at: Math.min(at, 0.5) });
        }
      }
      // The dull knock of a coupling rod, twice a turn of the wheel it rides (a drone's plan says
      // how loud it is, rodClank in src/voices.js): in the mix only. The half-turn is tracked even
      // when it is muted or above the cutoff, so no false knock sounds on the way back, and the
      // first sample after a refit is silent: only a change from a known half-turn may sound.
      const rod = u.rods?.[0];
      if (rod && v.drone) {
        const half = Math.floor(rod.wheel.angle / Math.PI);
        if (v.clank !== undefined && half !== v.clank && !solo && !wreck) {
          const knock = rodClank(speed);
          if (knock && v.drone.plan.clank > 0) this._burst(v.bus, { ...knock, pitch: v.pitch, gain: knock.gain * v.drone.plan.clank });
        }
        v.clank = half;
      }
      v.s = train.s;

      // Brakes biting as it comes to a stand.
      const braking = !wreck && !solo && train.brake > 0.2 && speed > 0.3 && speed < 5;
      if (braking && !v.squeal) {
        const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
        osc.type = 'sawtooth'; osc.frequency.value = 1900 + 900 * v.kind; g.gain.value = 0;
        osc.connect(g).connect(v.bus); osc.start();
        v.squeal = { osc, g };
        v.tones.add(osc);
      }
      if (v.squeal) {
        v.squeal.g.gain.setTargetAtTime(braking ? 0.035 * (1 - speed / 5) : 0, now, 0.12);
        v.squeal.osc.frequency.setTargetAtTime((1900 + 900 * v.kind) * (1 - 0.04 * speed), now, 0.1);
      }

      // The auto-driver whistles as it starts away from a stop.
      if (train.auto && v.dwell > 0 && train.dwell <= 0 && !train.home && !wreck && !solo) this.whistle(train, 0.9);
      v.dwell = train.dwell;
      v.speed = speed;
    }
    // A train that has left the game (going off shed or into the works) is not heard again by a
    // voice left running: its bus is faded to nothing, its oscillators and noise stopped and
    // disconnected, and the voice forgotten, so a train that comes back is fitted afresh.
    for (const [train, v] of [...this.voices]) if (!trains.includes(train)) {
      v.bus.gain.setTargetAtTime(0, now, 0.05);
      for (const layer of v.drone?.layers || []) {
        const nodes = layer.kind === 'tone' ? [layer.osc, layer.gain]
          : [layer.stream.src, layer.stream.filter, layer.stream.gain];
        for (const n of nodes) { try { n.stop(); } catch { /* already stopped */ } n.disconnect(); }
      }
      for (const s of [v.hiss, v.rumble]) {
        try { s.src.stop(); } catch { /* already stopped */ }
        s.src.disconnect(); s.filter.disconnect(); s.gain.disconnect();
      }
      if (v.squeal) { try { v.squeal.osc.stop(); } catch { /* already stopped */ } v.squeal.osc.disconnect(); v.squeal.g.disconnect(); }
      v.bus.disconnect(); v.pan.disconnect();
      this.voices.delete(train);
    }
  }
}
