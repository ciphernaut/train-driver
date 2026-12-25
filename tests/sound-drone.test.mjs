// Tests for src/sound.js: the drone (a continuous voice, src/voices.js) is built once for a
// train and rebuilt exactly once when the chosen variant changes in the settings panel
// (setSetting, src/settings.js). The audio context is a stand-in that counts oscillators made
// and stopped; the camera is a real THREE.PerspectiveCamera.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

globalThis.location = { search: '' };   // src/settings.js and src/sound.js read these as they load
globalThis.localStorage = { getItem: () => null, setItem() {} };

const { Sound, tryWhistles } = await import('../src/sound.js');
const { setSetting } = await import('../src/settings.js');
const { asBuilt } = await import('../src/roster.js');
const { buildPackVehicle, Train } = await import('../src/train.js');
const { DEFAULT_LAYOUT } = await import('../src/layout.js');
const { buildTrack } = await import('../src/world.js');
const { tyreHum, wheelRumble } = await import('../src/voices.js');

// A stand-in audio context: every node connects to whatever it is given, and every parameter an
// object with a value (setTargetAtTime records into it, so a test can read the level it was set
// to), and the oscillators made and stopped are counted. Every node also carries the marks of
// what has been done to it (started, stopped, cut loose from the graph), so a test can tell that
// a voice torn down (a train leaving the game) took its nodes with it.
const context = () => {
  const counts = { made: 0, stopped: 0 };
  const node = () => {
    const n = {
      started: false, stopped: false, cut: false,
      connect: x => { n.started ||= true; return x; },
      disconnect() { n.cut = true; },
      start() { n.started = true; },
      stop() { n.stopped = true; },
    };
    return Object.assign(n, Object.fromEntries(['gain', 'frequency', 'detune', 'Q', 'pan', 'playbackRate',
      'threshold', 'ratio', 'attack', 'release'].map(k => [k, {
        value: 0,
        setTargetAtTime(v) { this.value = v; },
        setValueAtTime(v) { this.value = v; },
        linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {},
      }])));
  };
  return {
    counts,
    sampleRate: 44100, currentTime: 0, state: 'running', destination: {},
    createGain: node, createStereoPanner: node, createDynamicsCompressor: node,
    createBiquadFilter: node, createBufferSource: node,
    createAnalyser: () => ({ fftSize: 2048, getFloatTimeDomainData() {}, connect: x => x }),
    createBuffer: (ch, len, rate) => ({ getChannelData: () => new Float32Array(len) }),
    createOscillator: () => { counts.made++; const o = node(); o.stop = () => { counts.stopped++; o.stopped = true; }; o.setPeriodicWave = () => {}; return o; },
    createPeriodicWave: (real, imag, opts) => ({ real, imag, opts }),
  };
};

// A stand-in train, as tools/voice-test.html builds one for the trolley (no pack yet: no
// manifest, so plain wheels, no exhausts and a machine running flat out).
const standIn = id => {
  const engine = { ...asBuilt(id), id };
  const radius = (engine.facts?.driverMm ?? 1400) / 2000;
  const wheels = Array.from({ length: engine.facts?.units || 1 }, () => ({ angle: 0, radius }));
  return {
    name: engine.name, engine, speed: 0, throttle: 1, s: 0, brake: 0, dwell: 0,
    auto: false, derailed: null, overdrive: false, home: null,
    machine: { revs: 1, draught: 1 },
    lead: {
      position: new THREE.Vector3(),
      userData: { length: 12, exhausts: [], wheels, rods: wheels.map(wheel => ({ wheel })) },
    },
  };
};

const rig = () => {
  const ctx = context();
  const sound = new Sound({ ctx, solo: 'drone' });
  sound.start();
  return { sound, ctx };
};
const drive = (sound, train, frames = 200) => {
  const camera = new THREE.PerspectiveCamera();
  for (let i = 0; i < frames; i++) { sound.ctx.currentTime += 1 / 60; sound.update(1 / 60, [train], camera); }
};

// ?try= before this plan opened the whistle listening box (tryPanel, src/sound.js) for any ?try=
// at all: now an entry with a colon is a drive's variant (src/settings.js) and opens nothing.
test('?try= is shared with the whistle listening test', () => {
  assert.equal(tryWhistles(null), null);
  assert.equal(tryWhistles('prop:rasp'), null);
  assert.equal(tryWhistles('prop:rasp,prop:drone'), null);
  assert.deepEqual(tryWhistles(''), []);
  assert.deepEqual(tryWhistles('belle-p8'), ['belle-p8']);
  assert.deepEqual(tryWhistles('belle-p8,prop:rasp'), ['belle-p8']);
});

test('a trolley\'s drone is built once: two oscillators after 200 frames', () => {
  setSetting('voiceProp', 'putter');
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 2);                 // the engine's tone and the propeller's
  assert.equal(ctx.counts.stopped, 0);
  assert.equal(sound._voice(train).tones.size, 2);
});

test('a choice that names nothing builds it once, not every frame', () => {
  setSetting('voiceProp', 'gone');
  const { sound, ctx } = rig();
  drive(sound, standIn('train-loco-prop'), 200);
  assert.equal(ctx.counts.made, 2);
  assert.equal(ctx.counts.stopped, 0);
});

test('a live switch stops the old oscillators and starts new ones, once', () => {
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 2);
  setSetting('voiceProp', 'rasp');
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 4);
  assert.equal(ctx.counts.stopped, 2);
  const tones = sound._voice(train).tones;
  assert.equal(tones.size, 2);
});

test('switching back and forth leaks nothing', () => {
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  for (let i = 0; i < 10; i++) { setSetting('voiceProp', i % 2 ? 'putter' : 'rasp'); drive(sound, train, 20); }
  assert.equal(ctx.counts.made - ctx.counts.stopped, 2);
});

test('an engine with no drive makes no oscillator at all', () => {
  const { sound, ctx } = rig();
  drive(sound, standIn('train-loco-pacific'), 200);
  assert.equal(ctx.counts.made, 0);
});

test('when the catalogue arrives the drone is not doubled', () => {
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 50);
  sound.setCatalogue([]);
  drive(sound, train, 150);
  assert.equal(ctx.counts.made - ctx.counts.stopped, 2);
});

// A train of the game's own (src/train.js), not the render page's stand-in: the tyres come from
// the vehicle's manifest through Train's getter, so what the manifest says is what sound.js hears.
test('a real Train on tyres hums on the hard road and does not knock on the rails', () => {
  const { sound, ctx } = rig();
  sound.solo = null;                                    // the whole voice, not one part of it
  const track = buildTrack(DEFAULT_LAYOUT);
  const trolley = new Train(track, [buildPackVehicle(
    { id: 'test', kind: 'train', train: { lengthM: 6, tyres: true } }, new THREE.Group())], []);
  const engine = new Train(track, [buildPackVehicle(
    { id: 'test', kind: 'train', train: { lengthM: 6 } }, new THREE.Group())], []);
  const camera = new THREE.PerspectiveCamera();
  const wasBurst = sound._burst.bind(sound);
  for (const [t, moving] of [[trolley, true], [engine, true], [trolley, false], [engine, false]]) {
    t.name = 'test';
    t.speed = moving ? 25 : 0;
    let knocks = 0;                                     // every rail joint makes two bursts
    sound._burst = (...a) => { knocks++; return wasBurst(...a); };
    for (let i = 0; i < 120; i++) { if (moving) t.s += 25 / 60; sound.update(1 / 60, [t], camera); }
    sound._burst = wasBurst;
    const v = sound._voice(t);
    if (t === trolley) {
      assert.equal(t.tyres, true);                      // through the getter, from the manifest
      assert.equal(v.joint, 0);                         // no rail joints under it
      assert.equal(knocks, 0);                          // so nothing knocks
      assert.equal(v.rumble.gain.gain.value, tyreHum(moving ? 25 : 0).gain);
      assert.equal(v.rumble.filter.frequency.value, tyreHum(moving ? 25 : 0).hz);
    } else {
      assert.equal(t.tyres, false);
      if (moving) assert.ok(knocks > 0, `a train on rails knocks (${knocks} bursts in 50 m)`);
      else assert.equal(knocks, 0);                     // standing: nothing knocks
      assert.equal(v.rumble.gain.gain.value, wheelRumble(moving ? 25 : 0).gain);
      assert.equal(v.rumble.filter.frequency.value, wheelRumble(moving ? 25 : 0).hz);
    }
    t.speed = 0;
  }
});

// A train that leaves the game (an engine going off shed, or into the works) must not be heard
// again: its voice's nodes are stopped and cut loose, and the voice forgotten (src/sound.js tears
// it down when a train is missing from the trains list for a frame).
test('a train that has left the game falls silent, and is not brought back by the sound switch', () => {
  setSetting('voiceProp', 'putter');
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 2);
  const v = sound.voices.get(train);
  const camera = new THREE.PerspectiveCamera();
  sound.ctx.currentTime += 1 / 60; sound.update(1 / 60, [], camera);   // it has left the trains list
  assert.ok(!sound.voices.has(train), 'its voice is forgotten');
  assert.equal(ctx.counts.stopped, 2, 'both of the drone\'s oscillators stopped');
  for (const layer of v.drone.layers) {
    const nodes = layer.kind === 'tone'
      ? [layer.osc, layer.gain] : [layer.stream.src, layer.stream.filter, layer.stream.gain];
    for (const n of nodes) {
      assert.ok(n.cut, 'cut loose from the graph');
      if (n === (layer.kind === 'tone' ? layer.osc : layer.stream.src)) assert.ok(n.stopped, 'a source that sounds is stopped');
    }
  }
  for (const s of [v.hiss, v.rumble]) assert.ok(s.src.stopped && s.src.cut && s.filter.cut && s.gain.cut, 'the steady noise is stopped too');
  assert.ok(v.bus.cut && v.pan.cut, 'the whole voice is cut loose from its bus');
  sound.toggle();                      // the player switches the sound off
  sound.ctx.currentTime += 1 / 60; sound.update(1 / 60, [], camera);
  assert.ok(!sound.voices.has(train), 'still gone with the sound off');
  sound.toggle();                      // ... and on again
  sound.ctx.currentTime += 1 / 60; sound.update(1 / 60, [], camera);
  assert.ok(!sound.voices.has(train), 'turning the sound on does not bring a departed train back');
  assert.equal(ctx.counts.made, 2, 'no new nodes were made for it');
});

test('a train that comes back is fitted afresh', () => {
  setSetting('voiceProp', 'putter');
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  const v = sound.voices.get(train);
  const camera = new THREE.PerspectiveCamera();
  sound.ctx.currentTime += 1 / 60; sound.update(1 / 60, [], camera);
  assert.equal(ctx.counts.stopped, 2);
  drive(sound, train, 10);             // it is back in the trains list
  assert.ok(sound.voices.has(train), 'a fresh voice is built');
  const again = sound.voices.get(train);
  assert.notEqual(again.bus, v.bus, 'a new bus, not the old one woken up');
  assert.equal(ctx.counts.made, 4);    // new oscillators; the old ones stay stopped
  assert.equal(ctx.counts.stopped, 2);
  assert.ok(!again.bus.cut, 'the new voice is wired into the graph');
});

test('a train still in the game keeps its nodes', () => {
  setSetting('voiceProp', 'putter');
  const { sound, ctx } = rig();
  const train = standIn('train-loco-prop');
  drive(sound, train, 200);
  const v = sound.voices.get(train);
  drive(sound, train, 200);            // still there, still sounding
  assert.equal(ctx.counts.stopped, 0);
  for (const layer of v.drone.layers) {
    for (const n of layer.kind === 'tone' ? [layer.osc, layer.gain] : [layer.stream.src, layer.stream.filter, layer.stream.gain])
      assert.ok(!n.cut, 'nothing was cut loose');
  }
  assert.ok(!v.bus.cut && !v.pan.cut && !v.hiss.src.stopped && !v.rumble.src.stopped);
});

// --- Spindle, the steam turbine engine ---------------------------------------------------------
// A stand-in Spindle: an engine with the turbine drive, so no facts are known of it — its four
// wheelsets as its manifest has them, in order: two bogie axles, the jackshaft's wheelset, and
// the driving wheelset the coupling rod rides. The rod's wheelset is the fourth, not the
// vehicle's first and not the jackshaft, and its radius (0.9 m) is one no other wheelset has,
// so a clank that follows the wrong wheelset of the four is caught by the count. `angle` is
// where in its half-turn the rod's wheelset starts (a little way inside it, as the plan says).
const spindle = (angle, machine = { revs: 0.5, steam: 0.5, draught: 0.5 }) => {
  const engine = { ...asBuilt('train-loco-turbine'), id: 'train-loco-turbine' };
  const driven = { angle, radius: 0.9 };                // the driving wheelset the rod rides
  const wheels = [
    { angle: 0, radius: 0.46 },                         // a bogie axle
    { angle: 0, radius: 0.46 },                         // the other bogie axle
    { angle: 0, radius: 0.99 },                         // the jackshaft's wheelset
    driven,
  ];
  return {
    name: engine.name, engine, machine, speed: 0, throttle: 1, s: 0, brake: 0, dwell: 0,
    auto: false, derailed: null, overdrive: false, home: null,
    lead: { position: new THREE.Vector3(), userData: { length: 12, exhausts: [], wheels, rods: [{ wheel: driven }] } },
  };
};

// Run `frames` of a sixtieth of a second each at `speed` (either sign: a train may run the other
// way), advancing the stand-in's place and every wheel with it, and record what each burst was:
// the arguments they were sounded with. What runs in between (the machine) stands still.
const sounds = (sound, train, speed, frames) => {
  const wasBurst = sound._burst.bind(sound);
  const bursts = [];
  sound._burst = (to, b) => { bursts.push({ ...b }); return wasBurst(to, b); };
  const camera = new THREE.PerspectiveCamera();
  for (let i = 0; i < frames; i++) {
    sound.ctx.currentTime += 1 / 60;
    const ds = speed / 60;
    train.s += ds; train.speed = speed;
    for (const w of train.lead.userData.wheels) w.angle += ds / w.radius;
    sound.update(1 / 60, [train], camera);
  }
  sound._burst = wasBurst;
  return bursts;
};
const clanks = bursts => bursts.filter(b => b.freq === 700);    // the rod's knock (rodClank, src/voices.js)

test('Spindle\'s drone is three oscillators and two noise streams, built once', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound, ctx } = rig();
  const train = spindle(0.5);
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 3);                 // the whine, blades and hum
  assert.equal(ctx.counts.stopped, 0);
  const drone = sound._voice(train).drone;
  assert.equal(drone.layers.length, 5);
  assert.equal(drone.layers.filter(l => l.kind === 'noise').length, 2);   // the roar and the rush
  assert.equal(sound._voice(train).tones.size, 3);
});

test('a live switch of voiceTurbine rebuilds it once and leaks nothing', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound, ctx } = rig();
  const train = spindle(0.5);
  drive(sound, train, 200);
  assert.equal(ctx.counts.made, 3);
  setSetting('voiceTurbine', 'rush');
  drive(sound, train, 200);                        // the switch: one rebuild, not one a frame
  assert.equal(ctx.counts.made, 6);
  assert.equal(ctx.counts.stopped, 3);
  assert.equal(sound._voice(train).tones.size, 3);
  for (let i = 0; i < 10; i++) { setSetting('voiceTurbine', i % 2 ? 'whine' : 'rush'); drive(sound, train, 20); }
  assert.equal(ctx.counts.made - ctx.counts.stopped, 3);
});

test('no exhaust beat is ever played for Spindle', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound } = rig();
  sound.solo = null;                               // the whole mix, not one part of it
  const driven = spindle(0.5);
  driven.lead.userData.exhausts = [{ type: 'plume' }];
  const played = sounds(sound, driven, 3, 600);    // ten seconds: nothing else is sounded
  for (const b of played) assert.ok(b.freq === 700 || b.freq === 170, `an exhaust burst at ${b.freq} Hz`);
  assert.ok(clanks(played).length > 0, 'the rods clank');
  assert.ok(played.some(b => b.freq === 170), 'the rail joints knock');
  // The same run on a Pacific (a piston engine) does give exhaust beats.
  const pacific = standIn('train-loco-pacific');
  pacific.lead.userData.exhausts = [{ type: 'steam' }];
  const plainly = sounds(sound, pacific, 3, 600);
  assert.ok(plainly.some(b => b.freq !== 170 && b.freq !== 700), 'exhaust beats');
  assert.equal(clanks(plainly).length, 0);
});

test('the rods clank twice a turn at low speed, in the mix only', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound } = rig();
  sound.solo = null;
  const turn = Math.round(2 * Math.PI * 0.9 / (2 / 60));         // frames in one wheel turn at 2 m/s
  const slow = sounds(sound, spindle(0.5), 2, turn);
  assert.equal(clanks(slow).length, 2, 'twice a turn of the rod\'s wheel');
  assert.ok(Math.abs(clanks(slow)[0].gain - 0.25) < 1e-9, 'the whole gain (rodClank, times the variant)');
  // Over a known distance the count is two a turn of the wheelset the rod rides (radius 0.9 m),
  // within one knock: a clank that follows the vehicle\'s first wheelset, or the jackshaft\'s,
  // cannot pass this.
  const road = 120;                                              // metres
  const far = clanks(sounds(sound, spindle(0.5), 2, Math.round(road * 30))).length;
  assert.ok(Math.abs(far - 2 * road / (2 * Math.PI * 0.9)) <= 1,
    `over ${road} m: ${far} clanks, wanted two a turn of the 0.9 m wheelset`);
  assert.equal(clanks(sounds(sound, spindle(0.5), 12, 400)).length, 0, 'from 9 m/s the wheels\' rhythm has it');
  const alone = rig();                                           // a solo\'d part: no clank in it
  assert.equal(clanks(sounds(alone.sound, spindle(0.5), 2, turn)).length, 0);
  setSetting('voiceTurbine', 'sing');                            // a variant with no clank
  assert.equal(clanks(sounds(sound, spindle(0.5), 2, turn)).length, 0);
});

test('the trolley and a Pacific never clank', () => {
  setSetting('voiceProp', 'putter');
  setSetting('voiceTurbine', 'whine');
  const { sound } = rig();
  sound.solo = null;
  const turn = Math.round(2 * Math.PI * 0.9 / (2 / 60));
  assert.equal(clanks(sounds(sound, standIn('train-loco-prop'), 2, turn)).length, 0, 'the trolley');
  const pacific = standIn('train-loco-pacific');
  pacific.lead.userData.exhausts = [{ type: 'steam' }];
  assert.equal(clanks(sounds(sound, pacific, 2, turn)).length, 0, 'the Pacific');
});

test('no false first clank, after a refit or on slowing down', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound } = rig();
  sound.solo = null;
  const to = rad => Math.round(rad * 27);          // frames at 2 m/s that turn the wheel `rad` radians
  // The rods start past a half-turn: the first sample must not clank (nothing has crossed yet).
  const fresh = spindle(Math.PI + 0.5);
  assert.equal(clanks(sounds(sound, fresh, 2, 30)).length, 0, 'no clank before anything crosses');
  // A refit (a change of variant) in a frame that crosses a half-turn: that frame is quiet (a
  // refit forgets the half-turn), nothing sounds until the wheel has gone half a turn further,
  // and the knock then is at the new variant's gain (rush knocks half as loud).
  sounds(sound, fresh, 2, to(1.0));
  fresh.lead.userData.rods[0].wheel.angle = 2 * Math.PI - 0.01;    // just short of a boundary
  setSetting('voiceTurbine', 'rush');
  assert.equal(clanks(sounds(sound, fresh, 2, 1)).length, 0, 'the refit frame crosses a half-turn and is quiet');
  assert.equal(clanks(sounds(sound, fresh, 2, to(Math.PI - 0.15))).length, 0, 'nothing before the wheel has gone half a turn further');
  const after = sounds(sound, fresh, 2, to(0.25));
  assert.equal(clanks(after).length, 1, 'the crossing half a turn after the swallowed one sounds');
  for (const c of clanks(after)) assert.ok(Math.abs(c.gain - 0.125) < 1e-9, 'rush knocks at half the gain');
  // Running the other way: twice a turn still.
  const reverse = spindle(Math.PI - 0.5);
  assert.equal(clanks(sounds(sound, reverse, -2, to(2 * Math.PI))).length, 2);
  // A wreck never clanks.
  const wrecked = spindle(0.5);
  sounds(sound, wrecked, 2, 1);                      // a voice exists, un-wrecked
  wrecked.derailed = { v: 0 };
  assert.equal(clanks(sounds(sound, wrecked, 2, to(2 * Math.PI))).length, 0);
  // Slowing to a crawl (below rodClank's window) and away again: the half-turn is still tracked,
  // so nothing false sounds on speeding up — only the boundaries the wheel really crosses.
  const crawl = spindle(0.5);
  sounds(sound, crawl, 2, to(1.0));
  assert.equal(clanks(sounds(sound, crawl, 0.1, 1000)).length, 0, 'a crawl is silent');
  assert.equal(clanks(sounds(sound, crawl, 2, to(2 * Math.PI))).length, 2, 'away again, only the boundaries');
});

test('returning from sing mid-half-turn is quiet', () => {
  setSetting('voiceTurbine', 'whine');
  const { sound } = rig();
  sound.solo = null;
  const to = rad => Math.round(rad * 27);
  const back = spindle(Math.PI + 0.5);               // past a boundary from the start
  sounds(sound, back, 2, to(1.0));                   // mid-half-turn
  setSetting('voiceTurbine', 'sing');
  assert.equal(clanks(sounds(sound, back, 2, to(2.0))).length, 0, 'a boundary crosses under sing: silent and tracked');
  setSetting('voiceTurbine', 'whine');               // the return, mid-half-turn
  assert.equal(clanks(sounds(sound, back, 2, 1)).length, 0, 'the frame of the return is quiet');
  const next = sounds(sound, back, 2, to(3.5));      // and the crossings after it sound, as loud as ever
  assert.equal(clanks(next).length, 1);
  assert.ok(Math.abs(clanks(next)[0].gain - 0.25) < 1e-9, 'the whole gain again');
});

