// Sound, made from scratch with Web Audio: no recordings, so nothing to license.
// Each train has its own voice (exhaust beats in time with its driving wheels, a hiss when it
// stands, wheels on rail joints, a rumble that grows with speed, brakes, a whistle) heard from
// where the camera is: quieter with distance, and to the left or right.
// The browser only lets sound start after the player has clicked, tapped or pressed a key.
import * as THREE from 'three';

const JOINT_M = 18;           // rail length: wheels knock at every joint
const SOUND_SPEED = 340;      // m/s, for the Doppler shift as a train comes past
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return (h % 1000) / 1000; };

export class Sound {
  constructor() {
    this.on = true;           // the player's choice; nothing is heard until start() has run
    this.ctx = null;
    this.voices = new Map();  // train -> its nodes and running state
    this._v = new THREE.Vector3(); this._q = new THREE.Quaternion();
  }

  /** Begin (call from a click, tap or key press). Safe to call again. */
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = this.ctx = new Ctx();
    this.master = ctx.createGain();
    this.master.gain.value = this.on ? 0.8 : 0;
    // A gentle limiter, so several trains and a crash together do not clip.
    const squash = ctx.createDynamicsCompressor();
    squash.threshold.value = -14; squash.ratio.value = 6; squash.attack.value = 0.004; squash.release.value = 0.2;
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.master.connect(squash).connect(this.meter).connect(ctx.destination);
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
  _burst(to, { freq, q = 1, type = 'bandpass', gain, attack = 0.004, decay, at = 0, pitch = 1 }) {
    const ctx = this.ctx, t = ctx.currentTime + at;
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = this.noise;
    filter.type = type; filter.frequency.value = freq * pitch; filter.Q.value = q;
    src.playbackRate.value = pitch;
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(gain, t + attack);
    env.gain.exponentialRampToValueAtTime(0.0005, t + attack + decay);
    src.connect(filter).connect(env).connect(to);
    src.start(t, Math.random() * 1.5);
    src.stop(t + attack + decay + 0.05);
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
    bus.gain.value = 0;
    bus.connect(pan).connect(this.master);
    const lead = train.lead.userData, kind = hash(train.name);
    const steam = (lead.exhausts || []).some(e => e.type !== 'diesel');
    v = {
      bus, pan, steam, kind,
      big: THREE.MathUtils.clamp((lead.length - 10) / 20, 0, 1),     // a longer engine has a deeper voice
      hiss: this._stream(bus, 5200, 0.6, 'highpass'),
      rumble: this._stream(bus, 110, 0.7, 'lowpass'),
      squeal: null, beat: null, joint: 0, speed: 0, dwell: 0, wrecked: false, s: train.s,
      far: null, pitch: 1, tones: new Set(),      // distance last frame, Doppler factor, oscillators sounding now
    };
    this.voices.set(train, v);
    return v;
  }

  // --- things that happen --------------------------------------------------------
  /** Blow a train's whistle for `secs`. Each engine has its own chord, lower for a big one. */
  whistle(train, secs = 1.3) {
    if (!this.ctx) return;
    const ctx = this.ctx, v = this._voice(train), t = ctx.currentTime;
    const root = 330 - 120 * v.big + 80 * v.kind, out = ctx.createGain();
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(0.5, t + 0.09);
    out.gain.setValueAtTime(0.5, t + secs);
    out.gain.linearRampToValueAtTime(0, t + secs + 0.28);
    out.connect(v.bus);
    // Three bells of a chime whistle; steam pressure makes the pitch climb as it opens and sag as it shuts.
    for (const [ratio, level] of [[1, 0.5], [1.26, 0.38], [1.5, 0.32], [2.52, 0.08]]) {
      const osc = ctx.createOscillator(), g = ctx.createGain(), f = root * ratio * (1 + (v.kind - 0.5) * 0.01);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f * 0.93, t);
      osc.frequency.exponentialRampToValueAtTime(f, t + 0.16);
      osc.frequency.setValueAtTime(f, t + secs);
      osc.frequency.exponentialRampToValueAtTime(f * 0.95, t + secs + 0.28);
      g.gain.value = level;
      osc.detune.value = 1200 * Math.log2(v.pitch);
      osc.connect(g).connect(out);
      osc.start(t); osc.stop(t + secs + 0.35);
      v.tones.add(osc);
      osc.onended = () => v.tones.delete(osc);
    }
    // The breath of steam through it.
    const src = ctx.createBufferSource(), band = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noise; band.type = 'bandpass'; band.frequency.value = root * 3; band.Q.value = 0.8; g.gain.value = 0.22;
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
    if (!this.ctx || this.ctx.state !== 'running' || dt <= 0) return;
    const now = this.ctx.currentTime;
    this._ambient(dt, camera);
    for (const train of trains) {
      const v = this._voice(train), lead = train.lead, u = lead.userData;
      const { gain, side } = this._hear(lead.position);
      // Doppler: the pitch rises while the train and the listener close, and falls as they part.
      // A jump in distance is the camera being moved, not motion, and is ignored.
      const far = this._v.copy(lead.position).distanceTo(camera.position);
      const closing = v.far === null || Math.abs(far - v.far) > 60 * dt + 2 ? 0 : (v.far - far) / dt;
      v.far = far;
      const want = THREE.MathUtils.clamp(SOUND_SPEED / (SOUND_SPEED - closing), 0.8, 1.25);
      v.pitch += (want - v.pitch) * Math.min(1, dt * 6);
      const cents = 1200 * Math.log2(v.pitch);
      for (const osc of v.tones) osc.detune.setTargetAtTime(cents, now, 0.05);
      for (const s of [v.hiss, v.rumble]) s.src.playbackRate.setTargetAtTime(v.pitch, now, 0.05);
      v.bus.gain.setTargetAtTime(gain, now, 0.08);
      v.pan.pan.setTargetAtTime(side, now, 0.08);
      const speed = Math.abs(train.speed), wreck = !!train.derailed;
      const working = (train.throttle > 0.05 ? 0.45 + 0.55 * train.throttle : 0.18) * (train.overdrive && !train.auto ? 1.6 : 1);   // hard at work, or drifting

      // Off the rails: one crash, then the grinding while it still slides.
      if (wreck && !v.wrecked) this._crash(v, Math.abs(train.derailed.v));
      v.wrecked = wreck;
      const sliding = wreck ? Math.abs(train.derailed.v) : 0;

      // Exhaust: four beats to a turn of the drivers, sharp when working and soft when drifting.
      const driver = u.rods?.[0]?.wheel || u.wheels?.[0];
      if (v.steam && driver && !wreck) {
        const beat = Math.floor(driver.angle / (Math.PI / 2));
        if (v.beat !== null && beat !== v.beat && speed > 0.25) {
          const rate = speed / (driver.radius * Math.PI / 2);                  // beats a second
          const tone = (520 - 260 * v.big + 120 * v.kind) * (1 + 0.1 * (Math.abs(beat) % 4 === 0));   // one beat in four a touch sharper
          this._burst(v.bus, { pitch: v.pitch, freq: tone, q: 0.9, gain: 2.2 * working, attack: 0.006, decay: THREE.MathUtils.clamp(0.45 / rate, 0.045, 0.26) });
          this._burst(v.bus, { pitch: v.pitch, freq: tone * 4.5, q: 0.5, gain: 0.55 * working, decay: THREE.MathUtils.clamp(0.3 / rate, 0.03, 0.16) });
        }
        v.beat = beat;
      }
      // Standing in steam: a hiss, and it sighs louder for a moment after stopping.
      v.hiss.gain.gain.setTargetAtTime(v.steam && !wreck ? 0.05 + 0.12 * Math.max(0, 1 - speed / 2) : wreck ? 0.2 : 0, now, 0.3);

      // Wheels: a rumble that grows with speed, and a knock at every rail joint from each bogie.
      v.rumble.gain.gain.setTargetAtTime(Math.min(1.4, speed / 22) + sliding / 12, now, 0.15);
      v.rumble.filter.frequency.setTargetAtTime(90 + speed * 5 + sliding * 30, now, 0.15);
      if (!wreck && speed > 0.5) {
        v.joint += Math.abs(train.s - v.s);
        if (v.joint > JOINT_M) {
          v.joint -= JOINT_M;
          const gap = 2.4 / speed;                                            // a bogie's two axles
          for (const at of [0, gap]) this._burst(v.bus, { pitch: v.pitch, freq: 170, q: 1.4, gain: Math.min(0.9, 0.25 + speed / 30), decay: 0.07, at: Math.min(at, 0.5) });
        }
      }
      v.s = train.s;

      // Brakes biting as it comes to a stand.
      const braking = !wreck && train.brake > 0.2 && speed > 0.3 && speed < 5;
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
      if (train.auto && v.dwell > 0 && train.dwell <= 0 && !train.home && !wreck) this.whistle(train, 0.9);
      v.dwell = train.dwell;
      v.speed = speed;
    }
  }
}
