// Sound, made from scratch with Web Audio: no recordings, so nothing to license.
// Each train has its own voice (exhaust beats in time with its driving wheels, a hiss when it
// stands, wheels on rail joints, a rumble that grows with speed, brakes, a whistle) heard from
// where the camera is: quieter with distance, and to the left or right.
// What an engine's exhaust, whistle and hiss sound like comes from src/voices.js: the voice of
// its real class (or the nearest one measured, voices/README.md), or else the plain voice.
// The browser only lets sound start after the player has clicked, tapped or pressed a key.
import * as THREE from 'three';
import { hash, voiceFor, exhaustBursts, whistlePlan, hissPlan, crossedAt } from './voices.js';

const JOINT_M = 18;           // rail length: wheels knock at every joint
const SOUND_SPEED = 340;      // m/s, for the Doppler shift as a train comes past

// --- LISTENING SPIKE (throwaway): ?try=... ---------------------------------------------------
// Above about 75 km/h the exhaust was heard to turn to noise. These are four things to try by
// ear, each alone or together, with a small panel of tick boxes so they can be switched while
// running: ?try=1 shows the panel with nothing ticked, ?try=gallop,notch starts with those on.
// Nothing here is measured or tested, and without ?try nothing changes. To be replaced by
// whichever of them is kept, built properly, or removed.
const TRIES = [
  ['nowheels', 'Wheels silent (no rumble, no rail joints)'],
  ['halfrumble', 'Rumble halved'],
  ['gallop', 'Gallop: the beats of a turn unequal'],
  ['notch', 'Notched up: shorter, sharper beats at speed'],
];
// The beats of one turn of the wheels: [how strong, how late as a share of the gap between beats].
// Invented, to hear whether a rhythm by the turn helps; the strengths keep the same power overall.
const GALLOP = {
  4: [[1.29, 0], [0.80, 0.14], [1.10, 0.02], [0.71, 0.10]],
  6: [[1.30, 0], [0.78, 0.12], [1.05, 0.02], [0.72, 0.10], [1.17, 0], [0.84, 0.13]],
};
function tryPanel() {
  if (typeof location === 'undefined' || typeof document === 'undefined') return null;
  const asked = new URLSearchParams(location.search).get('try');
  if (asked === null) return null;
  const on = new Set(asked.split(',')), state = {};
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;right:12px;top:50%;transform:translateY(-50%);z-index:50;padding:10px 12px;border-radius:8px;'
    + 'background:rgba(20,26,24,.85);color:#fff;font:13px/1.7 system-ui,sans-serif;max-width:280px';
  box.innerHTML = '<b>Listening test</b>';
  for (const [id, label] of TRIES) {
    state[id] = on.has(id);
    const row = document.createElement('label'), tick = document.createElement('input');
    row.style.cssText = 'display:block;cursor:pointer';
    tick.type = 'checkbox'; tick.checked = state[id]; tick.style.marginRight = '6px';
    tick.addEventListener('change', () => { state[id] = tick.checked; tick.blur(); });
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

  /** Listening spike: one beat's bursts, changed by whatever is ticked. `place` is which beat of the turn it is. */
  _tried(bursts, rate, place, beatsPerTurn) {
    const t = this.trying;
    let late = 0;
    if (t.gallop) {
      // Not at all below 4 beats a second (where it was heard to sound right), in full from 8.
      const much = Math.min(1, Math.max(0, (rate - 4) / 4)), [strong, share] = (GALLOP[beatsPerTurn] || GALLOP[4])[place];
      late = much * share / rate;
      bursts = bursts.map(b => ({ ...b, gain: b.gain * (1 + much * (strong - 1)) }));
    }
    if (t.notch) {
      // A driver shortens the cut-off as speed rises: each beat a shorter, sharper puff with more
      // of a gap after it. Not at all below 5 beats a second, in full from 15.
      const n = Math.min(1, Math.max(0, (rate - 5) / 10)), out = [];
      for (const b of bursts) {
        const c = { ...b };
        if (c.tau) {                                   // a measured voice
          c.tau = Math.max(0.012, Math.min(c.tau * Math.LN10, 0.3 / rate)) / Math.LN10;
          c.attack = Math.min(c.attack, 0.1 / rate);
          const q = c.q * (1 - 0.6 * n);               // broader, so less of a hum
          c.gain *= Math.sqrt(q / c.q); c.q = q;       // and no louder for it
          // An edge well above the band, a quarter of its power at most: the "ch" of the puff.
          const edge = { ...c, freq: c.freq * 6, q: 0.7 };
          edge.gain = Math.sqrt(0.25 * n * (c.gain ** 2 * c.freq / c.q) * edge.q / edge.freq);
          out.push(c); if (n > 0) out.push(edge);
        } else {                                       // the plain voice is short and bright already
          c.decay = Math.min(c.decay, 0.5 / rate);
          out.push(c);
        }
      }
      bursts = out;
    }
    return { bursts, late };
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
  setCountry({ lakes = [], forests = [] } = {}) { this.lakes = lakes; this.forests = forests; }

  /** The country round the camera: wind, birds (more of them near a wood), water lapping by a lake. */
  _ambient(dt, camera) {
    const ctx = this.ctx, now = ctx.currentTime, p = camera.position;
    const a = this.amb ||= {
      wind: this._stream(this.master, 420, 0.4, 'lowpass'), water: this._stream(this.master, 1500, 0.7, 'bandpass'),
      bird: 1.5, t: 0,
    };
    a.t += dt;
    // Wind comes and goes, and there is more of it high up.
    const gust = 0.5 + 0.3 * Math.sin(a.t * 0.23) + 0.2 * Math.sin(a.t * 0.71 + 1.3);
    a.wind.gain.gain.setTargetAtTime((0.02 + 0.03 * Math.min(1, Math.max(0, p.y - 10) / 80)) * gust, now, 0.5);
    a.wind.filter.frequency.setTargetAtTime(300 + 260 * gust, now, 0.5);
    const near = (list, reach) => {                 // 1 inside a patch, falling to 0 `reach` metres outside it
      let best = 0;
      for (const o of list || []) best = Math.max(best, 1 - Math.max(0, Math.hypot(p.x - o.cx, p.z - o.cz) - o.r) / reach);
      return Math.max(0, best);
    };
    const low = 1 - Math.min(1, Math.max(0, p.y - 25) / 60);      // neither is heard from high in the air
    a.water.gain.gain.setTargetAtTime(0.05 * near(this.lakes, 60) * low * (0.7 + 0.3 * Math.sin(a.t * 1.9)), now, 0.3);
    // Birds: a phrase of a few quick notes now and then, each bird with its own pitch and turn of phrase.
    a.bird -= dt * (1 + 3 * near(this.forests, 80)) * low;
    if (a.bird > 0) return;
    a.bird = 0.5 + Math.random() * 3.5;
    const out = ctx.createGain(), pan = ctx.createStereoPanner();
    out.gain.value = 0.02 + 0.035 * Math.random(); pan.pan.value = Math.random() * 1.6 - 0.8;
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
      far: null, pitch: 1, tones: new Set(),      // distance last frame, Doppler factor, oscillators sounding now
    };
    this._fit(v, train);
    this.voices.set(train, v);
    return v;
  }

  /** Choose a train's voice from the catalogue (src/voices.js) and tune its hiss to it. */
  _fit(v, train) {
    v.voice = voiceFor(train.engine ?? null, this.catalogue);
    const h = hissPlan(v.voice);
    v.hiss.filter.type = h.type; v.hiss.filter.frequency.value = h.freq; v.hiss.filter.Q.value = h.q;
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
    const w = whistlePlan(v.voice, { big: v.big, kind: v.kind, sampleRate: ctx.sampleRate });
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
      for (const s of [v.hiss, v.rumble]) s.src.playbackRate.setTargetAtTime(v.pitch, now, 0.05);
      v.bus.gain.setTargetAtTime(gain, now, 0.08);
      v.pan.pan.setTargetAtTime(side, now, 0.08);
      const speed = Math.abs(train.speed), wreck = !!train.derailed;
      const working = (train.throttle > 0.05 ? 0.45 + 0.55 * train.throttle : 0.18) * (train.overdrive && !train.auto ? 1.6 : 1);   // hard at work, or drifting

      // Off the rails: one crash, then the grinding while it still slides.
      if (wreck && !v.wrecked && !solo) this._crash(v, Math.abs(train.derailed.v));
      v.wrecked = wreck;
      const sliding = wreck ? Math.abs(train.derailed.v) : 0;

      // Exhaust: beats in time with the driving wheels (four to a turn for two cylinders, six for
      // three), sharp when working and soft when drifting. A Garratt's two engine units beat
      // each for itself, and since no two sets of wheels are quite alike or grip quite alike,
      // the second turns a shade faster in the reckoning: they drift in and out of step.
      const drivers = [...new Set((u.rods || []).map(r => r.wheel))];
      if (!drivers.length && u.wheels?.[0]) drivers.push(u.wheels[0]);
      if (v.steam && drivers.length && !wreck && only('exhaust')) {
        const { beatsPerTurn, units } = v.voice.rhythm, step = 2 * Math.PI / beatsPerTurn;
        for (let k = 0; k < units; k++) {
          const wheel = drivers[k] || drivers[0];
          const angle = wheel.angle * (1 + 0.012 * k) + 0.9 * k, beat = Math.floor(angle / step);
          if (v.beats[k] !== undefined && beat !== v.beats[k] && speed > 0.25) {
            const rate = speed / (wheel.radius * step);                        // beats a second
            const share = working * (units > 1 ? 0.75 : 1);                    // each unit does part of the work
            const at = crossedAt(v.angles[k], angle, step) * Math.min(dt, 0.05);   // when in the frame it fell, so the rhythm is even
            const plan = exhaustBursts(v.voice, { rate, working: share, beat, big: v.big, kind: v.kind });
            const { bursts, late } = this._tried(plan, rate, ((beat % beatsPerTurn) + beatsPerTurn) % beatsPerTurn, beatsPerTurn);   // listening spike
            for (const b of bursts) this._burst(v.bus, { ...b, at: at + late, pitch: v.pitch });
          }
          v.beats[k] = beat; v.angles[k] = angle;
        }
      }
      // Standing in steam: a hiss, and it sighs louder for a moment after stopping.
      v.hiss.gain.gain.setTargetAtTime(!only('hiss') ? 0 : v.steam && !wreck ? 0.05 + 0.12 * Math.max(0, 1 - speed / 2) : wreck ? 0.2 : 0, now, 0.3);

      // Wheels: a rumble that grows with speed, and a knock at every rail joint from each bogie.
      const wheels = this.trying.nowheels ? 0 : this.trying.halfrumble ? 0.5 : 1;                 // listening spike
      v.rumble.gain.gain.setTargetAtTime(solo ? 0 : wheels * Math.min(1.4, speed / 22) + sliding / 12, now, 0.15);
      v.rumble.filter.frequency.setTargetAtTime(90 + speed * 5 + sliding * 30, now, 0.15);
      if (!wreck && speed > 0.5 && !solo && !this.trying.nowheels) {
        v.joint += Math.abs(train.s - v.s);
        if (v.joint > JOINT_M) {
          v.joint -= JOINT_M;
          const gap = 2.4 / speed;                                            // a bogie's two axles
          for (const at of [0, gap]) this._burst(v.bus, { pitch: v.pitch, freq: 170, q: 1.4, gain: Math.min(0.9, 0.25 + speed / 30), decay: 0.07, at: Math.min(at, 0.5) });
        }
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
  }
}
