import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildTrack, buildTrackMesh, buildTerrain, makeGround, updatePoints, TRACK_STYLES } from './world.js';
import { loadScene, buildScenery } from './scene.js';
import { locate } from './layout.js';
import { Train, placeholderLoco, placeholderCoach, loadPackVehicle } from './train.js';
import { buildStop } from './stops.js';
import { CameraRig, MODES } from './cameras.js';
import * as input from './input.js';
import { Smoke } from './smoke.js';

// URL options:
//   ?scene=<pack id>          the world: layout, stops, terrain and scenery (default scene-ashby-vale;
//                             `none` or a missing pack gives the plain built-in world)
//   ?cam=<mode id>            starting camera (see cameras.js)
//   ?loco=<pack id>           locomotive pack (default train-loco-pacific, then train-br01, then a placeholder)
//   ?coach=<pack id>&n=4      coach pack and how many (default train-coach-teak)
//   ?consist=<id>,<id>,...    exact list of vehicles behind the locomotive
//   ?service=passenger|freight  freight runs a goods train that calls at depots, not stations
//   ?s=<metres>               how far along the line from its start the train begins
//   ?track=real|brick         how the track is drawn: ballasted railway, or studded toy-brick track (K switches)
//   ?points=<name>:<straight|branch>,...  set points by hand (names are labels in the layout)
//   ?speed=<m/s>              start already moving
//   ?pan=<yaw>,<pitch>,<zoom> swing a follow camera round from its home position (degrees, degrees, distance factor)
//   ?puck=debug               show the 3D mouse's raw axes, for checking a device
// Dev: ?shot=<name> saves one frame to scratch/shots/<name>.png once everything has loaded.
//      ?frames=<n> waits that many frames first (default 20), to let smoke or motion develop.
const params = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc4e8);
scene.fog = new THREE.Fog(0x9fc4e8, 300, 1700);

// Sky: a CC0 Poly Haven HDRI gives both the backdrop and the reflections that
// metallic (generated or imported) models need to not render black.
let skyReady = false;
new HDRLoader().setDataType(THREE.FloatType).load('./assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr', tex => {
  // The sun disc in a real sky is tens of thousands of times brighter than the rest and
  // overflows the blurred reflection maps to black; the sun light is a separate lamp anyway.
  const px = tex.image.data;
  for (let i = 0; i < px.length; i++) if (px[i] > 60) px[i] = 60;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = tex;
  scene.environment = tex;
  scene.environmentIntensity = 0.6;
  scene.fog.color.set(0xc3d3e0); // haze colour near this sky's horizon
  skyReady = true;
});

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 4000);

scene.add(new THREE.HemisphereLight(0xdcebff, 0x7d8a5c, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 500 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
const SUN_DIR = new THREE.Vector3(0.55, 0.62, 0.35).normalize();

// --- the line and what stands on it ------------------------------------------
const scenePack = params.get('scene') === 'none' ? null : await loadScene(params.get('scene') || 'scene-ashby-vale');
const track = buildTrack(scenePack?.layout);
const stops = await Promise.all(track.layout.stops.map(def => buildStop(track, def)));
const ground = makeGround(track, stops.map(st => ({ pos: st.pos, radius: 70 })), scenePack?.terrain);
let trackStyle = TRACK_STYLES.includes(params.get('track')) ? params.get('track') : 'real';
let trackMesh = buildTrackMesh(track, trackStyle);
scene.add(trackMesh, buildTerrain(ground, { trees: !scenePack }));
let scenery = null;
if (scenePack) scene.add(scenery = buildScenery(scenePack, track, ground));
for (const st of stops) scene.add(st.object);

// --- the train ---------------------------------------------------------------
// Each entry is a list of pack ids to try in order, ending in a built-in placeholder.
async function vehicle(ids, fallback) {
  for (const id of ids) {
    try { return await loadPackVehicle(id); }
    catch (e) { console.warn(`${e.message}; trying the next choice`); }
  }
  return fallback();
}
const freight = params.get('service') === 'freight';
const WAGONS = ['train-wagon-van', 'train-wagon-open', 'train-wagon-tank', 'train-wagon-flat-timber',
                'train-wagon-open', 'train-wagon-van', 'train-wagon-tank', 'train-wagon-van'];
const vehicles = [await vehicle([params.get('loco'), 'train-loco-pacific', 'train-br01'].filter(Boolean), placeholderLoco)];
const rake = params.get('consist') ? params.get('consist').split(',')
  : freight ? WAGONS
  : Array(Number(params.get('n') || 4)).fill(params.get('coach') || 'train-coach-teak');
for (const [i, id] of rake.entries()) {
  vehicles.push(await vehicle([id, ...(freight ? ['train-coach-teak'] : [])], () => placeholderCoach(i === 2 ? 0x24507a : 0x7a2230)));
}
const train = new Train(track, vehicles, stops);
if (params.get('service')) train.service = params.get('service');
for (const pair of (params.get('points') || '').split(',').filter(Boolean)) {
  const [name, mode] = pair.split(':'), sw = track.switches.find(x => x.id === name);
  if (sw && ['straight', 'branch'].includes(mode)) sw.mode = mode;
  else console.warn(`?points: cannot set "${pair}"`);
}
train.place(locate(track, 'start'));
train.s = Number(params.get('s') || 60);
train.speed = Number(params.get('speed') || 0);
scene.add(train.group);
const smoke = new Smoke();
scene.add(smoke.object);

const rig = new CameraRig(camera, train, track, renderer.domElement);
rig.setMode(params.get('cam') || 'chase');
if (params.get('pan')) {
  const [yaw = 0, pitch = 0, zoom = 1] = params.get('pan').split(',').map(Number);
  Object.assign(rig.pan, { yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, zoom });
}

// --- controls ----------------------------------------------------------------
const actions = {
  camPrev: () => rig.cycle(-1),
  camNext: () => rig.cycle(1),
  auto: () => { train.auto = !train.auto; train.throttle = 0; train.brake = train.auto ? 0 : 1; },
  faster: () => { train.auto = false; train.brake = 0; train.throttle = Math.min(1, train.throttle + 0.2); },
  slower: () => { train.auto = false; train.throttle = Math.max(0, train.throttle - 0.2); },
  brake: on => { train.auto = false; train.brake = on ? 1 : 0; if (on) train.throttle = 0; },
  reverse: () => { if (Math.abs(train.speed) < 0.5) { train.auto = false; train.dir *= -1; } },
  attach: () => rig.toggleAttached(),
  trackStyle: () => {
    trackStyle = TRACK_STYLES[(TRACK_STYLES.indexOf(trackStyle) + 1) % TRACK_STYLES.length];
    scene.remove(trackMesh);
    scene.add(trackMesh = buildTrackMesh(track, trackStyle));
  },
  // Cycle the next points ahead: chosen by the train, straight on, diverging.
  points: () => {
    const sw = train.nextPoints()?.sw;
    if (!sw || train.occupies(sw)) return;
    sw.mode = { auto: 'straight', straight: 'branch', branch: 'auto' }[sw.mode];
    train.reroute();
  },
  puck: async () => {
    try { $('puck').textContent = (await input.connectSpaceMouse()) || 'Connect 3D mouse'; }
    catch (e) { $('puck').textContent = `3D mouse: ${e.message || 'failed'}`; console.warn(e); }
  },
};
addEventListener('keydown', e => {
  if (e.repeat && e.code !== 'ArrowUp' && e.code !== 'ArrowDown') return;
  const n = e.code.startsWith('Digit') ? (Number(e.code.slice(5)) + 9) % 10 : -1; // 1..9 then 0
  if (n >= 0 && n < MODES.length) rig.setMode(MODES[n].id);
  else if (e.code === 'KeyF') rig.setMode('free');
  else if (e.code === 'ArrowUp') actions.faster();
  else if (e.code === 'ArrowDown') actions.slower();
  else if (e.code === 'Space') { actions.brake(true); e.preventDefault(); }
  else if (e.code === 'KeyR') actions.reverse();
  else if (e.code === 'KeyM') actions.auto();
  else if (e.code === 'KeyT') actions.attach();
  else if (e.code === 'KeyP') actions.points();
  else if (e.code === 'KeyK') actions.trackStyle();
  else if (e.code === 'BracketLeft') actions.camPrev();
  else if (e.code === 'BracketRight') actions.camNext();
});
addEventListener('keyup', e => { if (e.code === 'Space') actions.brake(false); });
for (const b of document.querySelectorAll('[data-act]')) {
  const act = b.dataset.act;
  if (act === 'brake') {
    b.addEventListener('pointerdown', () => actions.brake(true));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => train.brake && actions.brake(false));
  } else b.addEventListener('click', () => actions[act]());
}
if (!input.spaceMouseSupported()) $('puck').hidden = params.get('puck') !== 'debug', $('puck').disabled = true;
else input.reconnectSpaceMouse().then(name => { if (name) $('puck').textContent = name; }).catch(e => console.warn(e));
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
});

function hud() {
  const mode = MODES.find(m => m.id === rig.mode);
  $('cam').textContent = mode.label + (rig.mode === 'free' ? (rig.free.attached ? ' (riding)' : ' (loose)') : '');
  $('attach').hidden = rig.mode !== 'free';
  $('speed').textContent = `${Math.abs(train.speed * 3.6).toFixed(0)} km/h`;
  $('auto').textContent = train.auto ? 'Auto' : 'Manual';
  const pts = train.nextPoints();
  $('points').hidden = !pts;
  if (pts) $('points').textContent = `Points ${pts.sw.id} in ${pts.distance.toFixed(0)} m: ${pts.sw.state === 'straight' ? 'straight on' : 'diverging'}${pts.sw.mode === 'auto' ? ' (auto)' : ''}`;
  updatePoints(track);
  if (params.get('puck') === 'debug') $('help').textContent = input.spaceMouseDebug();
}

// --- main loop ---------------------------------------------------------------
// ?warp=<seconds> runs the simulation ahead before the first frame (used by tests and screenshots).
for (let t = Number(params.get('warp') || 0); t > 0; t -= 0.05) train.update(0.05);
train.smoke = smoke;   // only now, so a warp does not leave a trail of old puffs
window.game = { train, rig, stops, track, smoke, scenery };

$('loading').remove();
const timer = new THREE.Timer();
let frames = 0;
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.1);
  train.update(dt);
  rig.update(dt);
  smoke.update(dt, renderer);
  sun.target.position.copy(train.lead.position);   // keep the shadow box centred on the train
  sun.position.copy(train.lead.position).addScaledVector(SUN_DIR, 200);
  renderer.render(scene, camera);
  if (frames % 6 === 0) hud();
  if (skyReady && ++frames === Number(params.get('frames') || 20) && params.get('shot')) {
    const state = { scenery: scenery?.userData, points: Object.fromEntries(track.switches.map(x => [x.id, x.state])), spinning: train.vehicles.map(v => v.userData.wheels?.length || 0), wheelAngle: train.vehicles[1]?.userData.wheels?.[0]?.node.rotation.x, s: train.s, speed: train.speed, status: train.status, service: train.service, cam: rig.mode };
    renderer.domElement.toBlob(async png => {   // same tick as the render, so the buffer is still valid
      await fetch(`/scratch/shots/${params.get('shot')}.png`, { method: 'PUT', body: png });
      await fetch(`/scratch/shots/${params.get('shot')}.done`, { method: 'PUT', body: JSON.stringify(state) });
    });
  }
});
