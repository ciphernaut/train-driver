import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { segFrame, buildTrack, buildTrackMesh, buildTerrain, makeGround, updatePoints, TRACK_STYLES } from './world.js';
import { loadScene, loadKit, buildScenery } from './scene.js';
import { grow } from './grow.js';
import { DEFAULT_LAYOUT } from './layout.js';
import { buildTunnels } from './tunnel.js';
import { buildMines } from './mine-look.js';
import { buildBridges } from './bridge.js';
import { buildTrails } from './trails.js';
import { buildBanks } from './bank.js';
import { locate } from './layout.js';
import { NoRails } from './gauge.js';
import { Train, placeholderLoco, placeholderCoach, placeholderCrane, loadPackVehicle, FAR_M } from './train.js';
import { buildStop } from './stops.js';
import { CameraRig, MODES } from './cameras.js';
import * as input from './input.js';
import { Smoke } from './smoke.js';
import { Sky } from './sky.js';
import { daylight, underground, HAZE, advance, clock } from './daylight.js';
import { buildConsole } from './console.js';
import { Sound } from './sound.js';
import { loadVoices, voiceFor, cardVoiceLine } from './voices.js';
import { engineFor, giveTo, trailingT, ROSTER } from './roster.js';
import { voiceChoice } from './settings.js';
import { buildCard } from './card.js';
import { buildCards } from './cards.js';
import { cardFront, cardIds, cardNumber } from './collection.js';
import { buildUi } from './ui.js';
import { settings, setSetting, firstVisit, hasFound, markFound, gotCards, improvementOf, forgetAll } from './settings.js';
import { LATEST, news } from './changelog.js';
import { WORLDS, FIRST_OPENED, chosenWorld, plainAddress, withChoices, signalStyle } from './worlds.js';
import { buildMap } from './map.js';
import { buildLevers, updateLevers, watchLevers } from './levers.js';
import { leverReach } from './mine.js';
import { buildTables } from './table.js';
import { buildYard, yardPlace } from './yard.js';
import { landHole, wreckInPit } from './shed-look.js';
import { shedClear } from './shed.js';
import { shuntNet, buildShunt } from './shunt.js';
import { buildWagons } from './wagons.js';
import { planFleet, WAGONS } from './fleet.js';
import { buildBlocks, buildSignals, updateSignals } from './signals.js';
import { bothUnits } from './limits.js';

// URL options:
//   ?scene=<pack id>          the world: layout, stops, terrain and scenery (default: the one last chosen on
//                             the settings panel, else scene-ashby-vale; `none` or a missing pack gives
//                             the plain built-in world)
//   ?cam=<mode id>            starting camera (see cameras.js)
//   ?loco=<pack id>           locomotive pack (default train-loco-pacific, then train-br01, then a placeholder)
//   ?coach=<pack id>&n=4      coach pack and how many (default train-coach-teak)
//   ?consist=<id>,<id>,...    exact list of vehicles behind the locomotive
//   ?world=<seed>            a bigger world grown from the seed (any text): the line is cut at the layout's
//                             `grow` places and country let in, with hills, woods, lakes, rivers with bridges,
//                             halts, goods depots and a patch of dry country (src/grow.js);
//                             ?long=<pieces> how much longer each side is before it wanders (default 420);
//                             ?kits=off leaves out other kinds of country (packs/kit-*)
//   ?trains=1..6              how many trains run (default 2, or 4 in a grown world, or all that the scene's layout
//                             names); N switches which one you follow and drive
//                             (where the layout names its trains, ?loco, ?consist and ?service change the first of
//                             them, and ?coach, ?n and ?s do nothing)
//   ?service=passenger|freight  freight runs a goods train that calls at depots, not stations
//   ?s=<metres>               how far along the line from its start the train begins
//   ?track=real|brick         how the track is drawn: ballasted railway, or studded toy-brick track (K switches)
//   ?points=<name>:<straight|branch>,...  set points by hand (names are labels in the layout)
//   ?view=console|scenery     start at the driver's desk (C), or with nothing on screen but the view (H)
//   ?accidents=off            a train taken far too fast round a curve stays on the rails
//   ?crane=off                no breakdown crane: a derailed train rights itself after ten minutes
//   ?follow=<n>               start with the cameras on the n-th train (the breakdown crane is the last)
//   ?found=<pack>,...         (or none) which engines have been found, for this visit (src/settings.js)
//   ?seen=<pack>,...          (or none) which engines have only been seen, for this visit
//   ?improve=<pack>:can|done,...  (or none) which engines can be improved or have been, for this visit. Any one of
//                             ?found, ?seen and ?improve speaks for all three: one not given counts as none,
//                             whatever the browser keeps, and nothing marked on such a visit is kept
//   ?lit=1                    every lamp of a scene's mines burns from the start (else only what the scene lights)
//   ?sound=off                start silent (U or the Sound button turns it on)
//   ?voices=off               no measured voice parts from voices/ (every engine without a drive keeps the
//                             plain voice; a driven engine keeps its synthesised drone, and the atomic engine's
//                             card says plain muffled beats (?voices=off) beside its variant). For hearing
//                             the two against each other
//   ?steam=off                no smoke from the scenery's chimneys or steam from its leaks (V or the Steam button)
//   ?speed=<m/s>              start already moving
//   ?drive=<0..1>             start under the player's hand with the regulator this far open
//   ?stand=<label>,<alongM>   the first train stands with its front that far past the label, at rest, under
//                             the player's hand (a label the layout has not got, or a place with no rails
//                             for the train, leaves it where it was, with a warning)
//   ?pan=<yaw>,<pitch>,<zoom> swing a follow camera round from its home position (degrees, degrees, distance factor)
//   ?puck=debug               show the 3D mouse's raw axes, for checking a device
// The player's own settings (free-camera speed and sprint, how hard a 3D mouse pushes and turns)
// are kept in the browser, not the URL: src/settings.js, changed on the settings panel (the gear, or Esc).
// Dev: ?at=<label>,<alongM>,<offsetM>,<heightM>,<turnDeg>,<pitchDeg> stands the free camera at a spot set out
//      from the line as a scene's `place` rule is (offset positive to the right), that high above the
//      ground, turned from facing along the track (positive to the left) and tilted (negative is down).
//      ?card=1 opens the engine card (G), ?card=back turned over. ?cards=1 opens the collection of cards,
//      ?cards=<pack id> with that engine's large in it. ?menu=cam|train|settings|map opens that list or panel.
//      ?hold=loading leaves the loading screen up when everything has loaded, to look at it.
//      ?news=all shows the whole list of changes on the loading screen (src/changelog.js), whoever asks, and stamps nothing.
//      ?go=<start of a place's name> stands the free camera at that place, as a click in the map's list does.
//      ?hide=scenery,track,terrain,trains,stops,signals,yard leaves those out, to see what each costs to draw.
//      ?blow=1 starts with every engine's safety valves lifting.
//      ?shot=<name> saves one frame to scratch/shots/<name>.png once everything has loaded.
//      ?frames=<n> waits that many frames first (default 20), to let smoke or motion develop.
//      ?step=<seconds> gives the simulation, the smoke and the cameras this many seconds a frame in place of
//      the time that passed (?step=0 holds the world still, for a shot that can be taken again). ?od=1 starts
//      the first train in overdrive, which only tells under the player's hand, so with ?drive=.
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
scene.fog = new THREE.Fog(0x9fc4e8, HAZE.near, HAZE.far);

// Sky: a CC0 Poly Haven HDRI gives both the backdrop and the reflections that
// metallic (generated or imported) models need to not render black.
let skyReady = false;
new HDRLoader().setDataType(THREE.FloatType).load('./assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr', tex => {
  // The sun disc in a real sky is tens of thousands of times brighter than the rest and
  // overflows the blurred reflection maps to black; the sun light is a separate lamp anyway.
  const px = tex.image.data;
  for (let i = 0; i < px.length; i++) if (px[i] > 60) px[i] = 60;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  sky.setPhoto(tex);        // src/sky.js draws it, and the haze takes the colour of the hour
  skyReady = true;
});

const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.3, 4000);

// The time of day (src/daylight.js, drawn by src/sky.js). It starts at the hour on the settings
// panel and a day takes the minutes set there; ?time=<hour> starts at that hour with the clock
// stopped (for stills), unless ?day=<minutes> starts it again.
const sky = new Sky(scene);
let hour = params.has('time') ? Number(params.get('time')) || 0 : settings.hour, hourSet = settings.hour, glowT = 0;
const dayMin = () => (params.has('day') ? Number(params.get('day')) || 0 : params.has('time') ? 0 : settings.dayMin);

// The loading screen: each stage of setting the world up is named as it starts (with how far
// along the whole is, 0 to 1) and, when it is done, gets how long it took and a fact about it.
const loading = { rows: [], since: performance.now(), row: null };
function fact(text) { if (loading.row) loading.row.fact = text; }
async function stage(share, name) {
  const now = performance.now(), box = $('loading');
  if (loading.row) loading.row.s = (now - loading.since) / 1000;
  loading.since = now;
  loading.row = name ? { name } : null;
  if (name) loading.rows.push(loading.row);
  if (!box) return;
  box.querySelector('.bar-fill').style.width = `${Math.round(share * 100)}%`;
  box.querySelector('ul').replaceChildren(...loading.rows.map(r => {
    const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('i');
    li.className = r === loading.row ? 'now' : '';
    a.textContent = (r === loading.row ? '… ' : '✓ ') + r.name + (r.fact ? `: ${r.fact}` : '');
    b.textContent = r.s === undefined ? '' : `${r.s.toFixed(1)} s`;
    li.append(a, b);
    return li;
  }));
  // Let the browser draw it before the next stage keeps it busy (a hidden tab draws no frames, so do not wait for one for ever).
  await new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); setTimeout(done, 120); });
}

// What is new since this player was last here: the first thing on the loading screen, which
// then stays up until it is tapped away. A new player is shown nothing (?news=all shows the
// whole list, whoever asks). Nothing waits for a tap under a script (navigator.webdriver).
const fresh = news(params.get('news') === 'all' ? 0 : settings.seen, firstVisit && params.get('news') !== 'all', params.get('news') === 'all' ? 1000 : 8);
if (fresh.items.length && $('loading')) {
  const box = document.createElement('div'), h = document.createElement('h2'), ul = document.createElement('ol');
  box.className = 'news'; h.textContent = 'New since you last played';
  ul.append(...fresh.items.map(t => { const li = document.createElement('li'); li.textContent = t; return li; }));
  if (fresh.more) { const li = document.createElement('li'); li.textContent = `and ${fresh.more} more`; li.className = 'more'; ul.append(li); }
  box.append(h, ul);
  $('loading').querySelector('h1').after(box);
}
if (settings.seen !== LATEST && params.get('news') !== 'all') setSetting('seen', LATEST);

// --- the line and what stands on it ------------------------------------------
await stage(0.03, 'Fetching the scenery');
const wanted = chosenWorld(params, settings.world);
withChoices(params, settings, wanted);      // the panel's engine, number of trains and bigger world, where the address says nothing
let scenePack = wanted === 'none' ? null : await loadScene(wanted);
// A world chosen before that will not load is forgotten, and the game opens in the usual one.
if (!scenePack && !params.get('scene') && wanted !== WORLDS[0].id) {
  console.warn(`${wanted}: ${wanted === FIRST_OPENED && !settings.world ? 'the world a new player opens in' : 'chosen before'}, but it will not load; opening ${WORLDS[0].name}`);
  setSetting('world', '');
  scenePack = await loadScene(WORLDS[0].id);
}
// A bigger world grown from a seed (src/grow.js): more line, and country for it to run through.
let wild = null;
const KITS = ['kit-drylands'];
if (scenePack) fact(`${scenePack.props?.length || 0} kinds of thing`);
if (params.get('world')) {
  await stage(0.12, `Growing world “${params.get('world')}”`);
  try {
    // Kits: the scenery of other kinds of country the new land may have (?kits=off for none).
    const kits = scenePack && params.get('kits') !== 'off' ? (await Promise.all(KITS.map(loadKit))).filter(Boolean) : [];
    const grown = grow(scenePack || { layout: DEFAULT_LAYOUT }, { seed: params.get('world'), pieces: Number(params.get('long') || 420), kits: kits.map(k => k.kit) });
    if (scenePack) { scenePack = grown; for (const k of kits) scenePack.props3d.add(k.props3d); } else wild = grown;
  } catch (e) { console.warn(`world ${params.get('world')}: ${e.message}; keeping the line as it is`); }
}
// The land: a grown world's own size, or what the scene asks for, or 2,600 m square.
const land = (scenePack || wild)?.sizeM || scenePack?.terrain?.sizeM || 2600;
if ((scenePack || wild)?.grown) { const g = (scenePack || wild).grown; const some = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`; fact(`${some(g.halts.length, 'halt')}, ${some(g.rivers.length, 'river')}, ${some(g.hills, 'hill')}`); }
await stage(0.16, 'Laying the track');
const track = buildTrack((scenePack || wild)?.layout);
fact(`${(track.lapM / 1000).toFixed(1)} km round, ${track.switches.length} sets of points`);
await stage(0.2, 'Building the stations');
const stops = await Promise.all(track.layout.stops.map(def => buildStop(track, def)));
// The engine shed (a turntable and its roads, src/yard.js) needs level, open ground too.
const hidden = (params.get('hide') || '').split(',').filter(Boolean);      // (with the yard hidden the land is whole: no hole where its pit was)
const yardDef = params.get('yard') === 'off' ? null : track.layout.yard;
const clearings = stops.map(st => ({ pos: st.pos, radius: st.clearM || 70 }));
if (yardDef) clearings.push({ pos: yardPlace(track, yardDef).pos, radius: shedClear(yardDef), pit: hidden.includes('yard') ? 0 : landHole(yardDef) });
fact(`${stops.length} stops`);
await stage(0.26, 'Shaping the land');
const ground = makeGround(track, clearings, (scenePack || wild)?.terrain);
const settle = ground.pits.length ? wreckInPit(ground.pits) : null;      // a wreck in the engine shed's pit lies on its floor
{ const [w, d] = Array.isArray(land) ? land : [land, land]; fact(`${(w / 1000).toFixed(1)} by ${(d / 1000).toFixed(1)} km`); }
let trackStyle = TRACK_STYLES.includes(params.get('track')) ? params.get('track') : 'real';
let trackMesh = buildTrackMesh(track, trackStyle);
let levers = buildLevers(track, trackStyle);
scene.add(levers);
const tables = buildTables(track);          // turntables the player works (TT96 pieces)
scene.add(tables.group);
await stage(0.34, 'Painting the fields');
const terrain = buildTerrain(ground, { trees: !scenePack, size: land });
let tunnels = buildTunnels(track, ground, trackStyle);       // where a scene's hill stands over the line
let mines = buildMines(track, ground, trackStyle, { glow: sky.fireLook.map });       // and the inside of one that is a mine
let map = null;                                              // made further down, once the stops and the trains are
if (params.get('lit')) mines.userData.light(true);
// Lit while the game runs, the map draws their galleries too. (The mines there are now: K makes them again.)
const lightMines = on => { mines.userData.light(on); map?.repaint(); return on; };
let bridges = buildBridges(track, ground, trackStyle);       // where the line crosses a scene's river
scene.add(trackMesh, terrain, tunnels, mines, bridges, buildBanks(track, ground));   // banks: earth under raised track a layout marks `bank`
// An engine off shed is one more train on the line until it is back on the turntable.
const yard = yardDef ? buildYard(track, yardDef, trackStyle, {
  leave: t => { if (!trains.includes(t)) trains.push(t); },
  arrive: t => { const i = trains.indexOf(t); if (i >= 0) trains.splice(i, 1); },
  trains: () => trains,
  tow: t => shunt?.towed(t) || [],         // wagons coupled to a driven train in the shunting yard
  accidents: params.get('accidents') !== 'off',
}) : null;
if (yard) scene.add(yard.group);
// The shunting yard (src/shunt.js): its track is part of the layout; this is its pilot and wagons.
const shunt = params.get('yard') !== 'off' && track.layout.shunt ? buildShunt(shuntNet(track, track.layout.shunt)) : null;
if (shunt) scene.add(shunt.group);
// Wagons standing on plain track (src/wagons.js): a layout's `standing`, and whatever a train sets down.
const meetings = [];        // the last meetings, newest last: { kind, by, into, speed, coupled } (names, m/s, how many vehicles coupled)
const wagons = buildWagons(track, { shunt, onMeet: m => { meetings.push({ kind: m.kind, by: m.by.name, into: m.into.name, speed: m.speed, coupled: m.coupled || 0 }); if (meetings.length > 50) meetings.shift(); } });
scene.add(wagons.group);
let scenery = null;
await stage(0.55, 'Planting trees and building houses');
if (scenePack) scene.add(scenery = buildScenery(scenePack, track, ground, land));
if (scenery) fact(`${scenery.userData.copies.toLocaleString('en')} things`);
// Footpaths (a scene's `trails`): ribbons on the land, footbridges over water, boarded crossings over rails.
const trails = buildTrails(scenePack?.trails, ground, terrain);
scene.add(trails);
if (scenery && params.get('steam') === 'off') scenery.userData.steam = false;
for (const st of stops) scene.add(st.object);

// --- the train ---------------------------------------------------------------
// Each entry is a list of pack ids to try in order, ending in a built-in placeholder.
async function vehicle(ids, fallback) {
  const weigh = v => { v.userData.weightT = trailingT(v.userData.meta?.id, v.userData.length); return v; };   // so a train knows its load as wagons come and go
  for (const id of ids) {
    try { return weigh(await loadPackVehicle(id)); }
    catch (e) { console.warn(`${e.message}; trying the next choice`); }
  }
  return weigh(fallback());
}
async function makeTrain({ locos, rake, service, at, along, label = 'start', name, lead = placeholderLoco, facing = 1, waits }) {
  const vehicles = [await vehicle(locos, lead)];
  // A vehicle whose pack says it does not couple runs alone, whatever the URL asks to be put
  // behind it; its service is its own (or 'light', which calls nowhere).
  const leadTrain = vehicles[0].userData.meta?.train;
  if (leadTrain?.couples === false) {
    rake = [];
    service = leadTrain.service || 'light';
  }
  const goods = service !== 'passenger';
  // A consist vehicle whose pack says it does not couple runs alone: it cannot be part of a
  // train, so it is left out (with one warning, below) rather than coupled in behind the lead.
  const alone = [];
  for (const [i, id] of (rake || []).entries()) {
    const v = await vehicle([id, ...(goods ? ['train-coach-teak'] : [])], () => placeholderCoach(i === 2 ? 0x24507a : 0x7a2230));
    if (v.userData.meta?.train?.couples === false) alone.push(id);
    else vehicles.push(v);
  }
  if (alone.length) console.warn(`${alone.join(', ')} run${alone.length > 1 ? '' : 's'} alone; left out of the consist`);
  const t = new Train(track, vehicles, stops);
  t.service = service;
  t.accidents = params.get('accidents') !== 'off';
  t.groundY = (x, z) => ground.at(x, z).y; t.settle = settle;
  const loco = (vehicles[0].userData.meta?.id || 'train').replace(/^train-(loco-)?/, '');
  // The engine's name and figures come from the roster; `duty` says what the train is for.
  t.engine = engineFor(vehicles[0].userData.meta?.id || 'none');
  t.trailT = vehicles.slice(1).reduce((sum, v) => sum + trailingT(v.userData.meta?.id, v.userData.length), 0);
  t.name = t.engine.name;
  t.duty = name || (service === 'freight' ? 'goods' : service);
  // A goods train (or one of the service the layout's `shunt.service` names) makes a trip to the
  // yard after every third call at a depot, if the yard will have it: it keeps to the outer line
  // round to the reception road, where the pilot takes wagons off its tail and puts others on (src/shunt.js).
  if (shunt && service === (track.layout.shunt?.service || 'freight')) {
    t.usual = service;
    let calls = 0;
    t.onCall = stop => {
      if (stop.type === 'yard') shunt.receive(t);
      else if (t.auto && ++calls % 3 === 0 && shunt.book(t)) t.service = 'trip';
    };
  }
  // `along`: with its front that far round the main line from the label, whatever route its service would take.
  { const loc = locate(track, label, along || 0); t.place(facing < 0 ? { ...loc, dir: -loc.dir } : loc,      // facing -1: against the way the line is laid
    along !== undefined ? 0 : at ?? t.length / 2); }     // by default, standing with its middle at the label
  if (waits) { t.waits = service; t.parked = true; }      // it stands until the player takes it out
  scene.add(t.group);
  return t;
}
for (const pair of (params.get('points') || '').split(',').filter(Boolean)) {
  const [name, mode] = pair.split(':'), sw = track.switches.find(x => x.id === name);
  if (sw && ['straight', 'branch'].includes(mode)) sw.mode = mode;
  else console.warn(`?points: cannot set "${pair}"`);
}
buildBlocks(track, locate(track, 'start'), [...stops.map(st => ({ pos: st.pos, radius: st.lengthM / 2 + 20 })),
  ...[...ground.tunnels, ...ground.bridges].map(p => ({ pos: p, radius: 30 }))]);       // no signal in a tunnel or just outside its mouth, nor on a bridge
yard?.signal();                                // a through shed's turntable is a section too
await stage(0.75, 'Raising steam');
// The trains the layout names, or the engine's own list, as the URL would have them (src/fleet.js);
// the cameras open on the first. That one goes its own route to where it starts on the engine's own line.
const trains = [];
for (const [i, { label, alongM, ...what }] of planFleet(track.layout, params, track.lapM).entries()) {
  try { trains.push(await makeTrain({ ...what, label, ...(i === 0 && !track.layout.trains?.length ? { at: alongM } : { along: alongM }) })); }
  catch (e) { if (!(e instanceof NoRails)) throw e; console.warn(`train left out: ${e.message}`); }
}
if (!trains.length) trains.push(await makeTrain({ locos: [], service: 'light' }));      // every one refused: the plain stand-in engine, so there is something to follow
// The breakdown crane waits in steam at the works (a stop that serves 'breakdown') until a train
// comes off the rails; see breakdown() below.
let crane = null;
if (params.get('crane') !== 'off' && params.get('accidents') !== 'off' && track.layout.stops.some(st => st.serves?.includes('breakdown'))) {
  const home = track.layout.stops.find(st => st.serves.includes('breakdown'));
  try { crane = await makeTrain({ locos: ['train-crane-steam'], lead: placeholderCrane, rake: ['train-wagon-van'], service: 'breakdown', label: home.at, name: 'Breakdown crane' }); }
  catch (e) { if (!(e instanceof NoRails)) throw e; console.warn(`crane left out: ${e.message}`); }
  // (It keeps to the outer line, unless there are lines each way: then it goes home as any train would.)
  if (crane) trains.push(Object.assign(crane, { home: true, outer: track.layout.lines !== 'each-way', accidents: false }));
}
// Engines waiting to be found (a layout's `find`): each stands where the layout says, in no list
// and on no map, until the player's camera or train comes within FIND_M of it. Found, it is the
// player's from then on, and at the next start it is on shed with the others.
const FIND_M = 40;
for (const f of track.layout.find || []) {
  if (hasFound(f.loco)) continue;
  try {
    const t = await makeTrain({ locos: [f.loco], rake: [], service: 'light', label: f.at, along: f.alongM || 0, facing: f.facing, waits: true, name: f.name });
    t.hidden = f.loco;
    trains.push(t);
  } catch (e) { console.warn(`find: ${e.message}`); }
}
// Spare engines on shed: two that are not out on the line, if they fit the turntable. A layout
// may ask for every kind of engine no train has (`spares: 'all'`), one road left free to move them by.
if (yard) {
  const out = new Set(trains.flatMap(t => t.vehicles.map(v => v.userData.meta?.id)));
  const every = yardDef.spares === 'all', most = every ? Math.max(2, yard.roads.length - 1) : 2;
  const kinds = every ? Object.keys(ROSTER).filter(id => id.startsWith('train-loco-')) : ['train-loco-steampunk', 'train-loco-saddle', 'train-loco-pacific', 'train-loco-garratt'];
  const spare = kinds.filter(id => !out.has(id) && (!ROSTER[id].toFind || hasFound(id)));      // (one still to be found is not on any shed)
  for (const id of [...spare, ...(spare.length < 2 ? ['train-loco-saddle', 'train-loco-pacific'] : [])]) {
    if (yard.engines.length >= most) break;
    try {
      const t = yard.addEngine(await loadPackVehicle(id));
      if (!t) continue;
      t.engine = engineFor(id); t.name = t.engine.name;
      t.groundY = (x, z) => ground.at(x, z).y; t.settle = settle;
    } catch (e) { console.warn(`shed: ${e.message}`); }
  }
}
// The shunting yard's pilot and four cuts of wagons for it to sort.
if (shunt) {
  try {
    if (track.layout.shunt.pilot !== false) shunt.addEngine(await vehicle(['train-loco-saddle'], placeholderLoco));
    for (const cut of [[0, 1, 2], [3, 4], [5, 6, 7], [4, 0]]) shunt.addCut(await Promise.all(cut.map(i => vehicle([WAGONS[i]], () => placeholderCoach(0x7a2230)))));
  } catch (e) { console.warn(`shunting yard: ${e.message}`); }
}
// Wagons left standing (a layout's `standing`): real ones, that a train can back on to and couple (src/wagons.js).
for (const def of track.layout.standing || []) {
  try {
    const cut = wagons.stand(await Promise.all(def.rake.map(id => vehicle([id], () => placeholderCoach(0x7a2230)))), locate(track, def.at, def.alongM || 0), def);
    cut.groundY = (x, z) => ground.at(x, z).y; cut.settle = settle;
  } catch (e) { console.warn(`standing wagons: ${e.message}`); }
}
for (const t of trains) t.update(0);          // take up their blocks before anything moves
let train = trains[0];                          // the train the cameras follow and the controls drive
train.speed = Number(params.get('speed') || 0);
if (params.get('blow')) for (const t of trains) t.pressure = 1;
if (params.get('drive')) Object.assign(train, { auto: false, throttle: THREE.MathUtils.clamp(Number(params.get('drive')), 0, 1) });
if (params.get('od')) train.overdrive = true;   // ?od=1: in overdrive from the start (it only tells with ?drive=)
// ?stand=<label>,<alongM>: the first train stands with its front there, at rest, under the player's hand.
if (params.get('stand')) {
  const [label, along = 0] = params.get('stand').split(',');
  try {
    train.reroute();                // hand back what it had asked for ahead of where it was
    train.place(locate(track, label, Number(along) || 0));
    Object.assign(train, { auto: false, speed: 0, throttle: 0, brake: 1 });
    train.update(0);                // take up the blocks where it stands now
  } catch (e) { console.warn(`?stand: cannot stand the train at "${label}": ${e.message}`); }
}
fact(`${trains.length} trains`);
await stage(0.92, 'Setting the signals');
// Semaphores or colour lights: the address, the player's setting, or the world's own (src/worlds.js).
const signalsAs = () => signalStyle(scenePack?.id, settings.signals, params.get('signals'));
let signalsStyle = signalsAs();
let signals = buildSignals(track, ground, yard ? yard.roads.map(r => r.seg) : [], signalsStyle);
fact(`${track.signals.length} signals`);
scene.add(signals);
const smoke = new Smoke(1100);
scene.add(smoke.object);

const followed = trains[Number(params.get('follow') || 1) - 1] || train;
const rig = new CameraRig(camera, followed, track, renderer.domElement);
rig.ways = trails.userData.ways;                 // the Walking view follows a scene's footpaths
rig.ground = ground;
rig.mines = { at: p => mines.userData.at(p) };     // (the mines there are now: K makes them again)
rig.setMode(params.get('cam') || 'chase');
if (params.get('at')) {
  const [label, ...n] = params.get('at').split(','), [along = 0, off = 0, high = 3, turn = 0, pitch = 0] = n.map(Number);
  // (`at=@<east>_<north>,<m north of that>,<m east>,<height>,<turn from north>,<pitch>`: a spot on the plan, away from any label.)
  const plan = label.startsWith('@') ? label.slice(1).split('_').map(Number) : null;
  const loc = plan ? null : locate(track, label, along), f = plan ? { pos: new THREE.Vector3(plan[0], 0, -plan[1]), side: new THREE.Vector3(1, 0, 0), tan: new THREE.Vector3(0, 0, -1) } : segFrame(loc.seg, loc.d, loc.dir, {});
  if (plan) f.pos.z -= along;
  const x = f.pos.x + f.side.x * off, z = f.pos.z + f.side.z * off;
  rig.setMode('free');
  rig.free.pos.set(x, ground.at(x, z).y + high, z);
  Object.assign(rig.free, { yaw: Math.atan2(-f.tan.x, -f.tan.z) + turn * Math.PI / 180, pitch: pitch * Math.PI / 180, attached: false });
}
if (params.get('pan')) {
  const [yaw = 0, pitch = 0, zoom = 1] = params.get('pan').split(',').map(Number);
  Object.assign(rig.pan, { yaw: yaw * Math.PI / 180, pitch: pitch * Math.PI / 180, zoom });
}

// --- controls ----------------------------------------------------------------
// Sound is synthesised (src/sound.js). Browsers keep it silent until the player first clicks,
// taps or presses a key, so it is started from the first of those.
const sound = new Sound();
sound.setCountry({ lakes: ground.lakes, forests: ground.forests, plant: scenery?.userData.plant });
const voicesOn = params.get('voices') !== 'off';
const voices = [];           // measured voices of real engines (voices/), loaded below once the card exists
if (params.get('sound') === 'off') sound.on = false;
for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => sound.start(), { capture: true });
// What is on screen over the 3D view: the plain buttons ('hud'), the driver's desk ('console'),
// or nothing at all but a faint button to come back ('scenery').
let view = 'hud', viewBefore = 'hud';
function frame() {
  // With the desk up, shift the picture so the horizon sits in what is left of the screen.
  const w = innerWidth, h = innerHeight, desk = view === 'console' ? $('desk').offsetHeight : 0;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  if (desk) camera.setViewOffset(w, h, 0, desk * 0.45, w, h); else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}
function setView(v) {
  if (v !== 'scenery') viewBefore = v; else if (view !== 'scenery') viewBefore = view;
  view = v;
  document.body.dataset.view = v;
  $('desk').hidden = v !== 'console';
  if (v === 'scenery') { ui.closeAll(); map.close(); cards.close(); }
  if (v === 'console' && !['cab', 'free'].includes(rig.mode)) rig.setMode('cab');
  frame();
}
// The trains on the list: those on the line, then the engines on shed.
const listed = () => [...trains.filter(t => !t.hidden), ...(yard ? yard.engines.map(e => e.train).filter(t => !trains.includes(t)) : [])];
// An engine on shed is the shed's to move: the player's hand does nothing until it is off the table.
const shedHas = () => { if (!yard?.holds(train)) return false; note = yard.call(train) || 'The shed has this engine'; noteFor = 4; return true; };
const actions = {
  sound: () => sound.toggle(),
  steam: () => { if (scenery) scenery.userData.steam = !scenery.userData.steam; },
  // Set down the wagons the train has coupled to: those in tow in the yard (only in an empty siding), or else those picked up on plain track.
  uncouple: () => { const why = shunt?.towed(train).length ? shunt.setDown(train) : wagons.setDown(train); if (why) { note = why; noteFor = 4; } },
  couple: () => { const why = wagons.near(train) || !shunt ? wagons.couple(train) : shunt.couple(train); if (why) { note = why; noteFor = 4; } },
  turn: () => { const why = train.turnTable(); if (why) { note = why; noteFor = 4; } },
  // Overdrive: the engine gives far more than it was built for, as long as the player is driving.
  danger: () => { if (!shedHas()) train.passDanger(); },
  // Off the rails: the player puts it straight back, and the crane, if it was coming, turns for its next job or for home.
  recover: () => {
    if (!train.derailed) return;
    if (train.recover()) { train.auto = false; note = `${train.name} is back on the rails`; noteFor = 4; }
    else { note = `Only a rail explorer's party can put it back themselves: ${train.name} waits for the crane`; noteFor = 5; }
  },
  overdrive: () => { if (shedHas()) return; train.overdrive = !train.overdrive; if (train.overdrive) { train.auto = false; train.brake = 0; } },
  card: () => { cards.close(); if (card.open) card.hide(); else card.show(train.engine); },
  cards: () => { ui.closeAll(); map.close(); card.hide(); cards.toggle(); },
  whistle: () => { sound.start(); sound.whistle(train); },
  console: () => setView(view === 'console' ? 'hud' : 'console'),
  scenery: () => setView(view === 'scenery' ? viewBefore : 'scenery'),
  camMenu: () => { cards.close(); ui.cameras(); },
  trainMenu: () => { cards.close(); ui.trains(); },
  settings: () => { cards.close(); ui.settings(); },
  keys: () => { cards.close(); ui.keys(); },
  credits: () => { cards.close(); ui.credits(); },
  sprint: () => { rig.sprint = !rig.sprint; },
  map: () => { cards.close(); ui.closeAll(); map.toggle(); },
  camPrev: () => rig.cycle(-1),
  camNext: () => rig.cycle(1),
  auto: () => { if (shedHas()) return; train.overdrive = false; train.auto = !train.auto; train.throttle = 0; train.brake = train.auto ? 0 : 1; if (train.auto) train.dir = 1; },
  faster: () => { if (shedHas()) return; train.auto = false; train.brake = 0; train.throttle = Math.min(1, train.throttle + 0.2); },
  slower: () => { if (shedHas()) return; train.auto = false; train.throttle = Math.max(0, train.throttle - 0.2); },
  brake: on => { if (yard?.holds(train)) return; train.auto = false; train.brake = on ? 1 : 0; if (on) train.throttle = 0; },
  reverse: () => { if (shedHas()) return; if (Math.abs(train.speed) < 0.5) { train.auto = false; train.dir *= -1; } },
  attach: () => rig.toggleAttached(),
  // Follow and drive the next train; the one left behind carries on under its auto-driver.
  nextTrain: () => { const mine = trains.filter(t => !t.hidden); actions.followTrain(listed().indexOf(mine[(Math.max(mine.indexOf(train), -1) + 1) % mine.length])); },
  // (An engine on shed can be picked from the list: the shed turns it out, and keeps it until it is off the table.)
  followTrain: i => {
    const next = listed()[i];
    if (!next) return;
    if (next === train) { const again = yard?.call(train); if (again) { note = again; noteFor = 6; } return; }   // picked again while on shed: asked for again
    if (!yard?.holds(train)) Object.assign(train, { auto: true, throttle: 0, brake: 0, dir: 1, overdrive: false });
    train = next;
    const said = yard?.call(train);
    if (said) { note = said; noteFor = 6; }
    rig.train = train; rig.snap = true; rig.spot = null;
    if (card.open) card.show(train.engine);
  },
  trackStyle: () => {
    trackStyle = TRACK_STYLES[(TRACK_STYLES.indexOf(trackStyle) + 1) % TRACK_STYLES.length];
    scene.remove(trackMesh);
    scene.add(trackMesh = buildTrackMesh(track, trackStyle));
    scene.remove(levers);
    scene.add(levers = buildLevers(track, trackStyle));
    scene.remove(tunnels);
    scene.add(tunnels = buildTunnels(track, ground, trackStyle));
    const lit = mines.userData.mines.some(m => m.lit);
    scene.remove(mines);
    scene.add(mines = buildMines(track, ground, trackStyle, { glow: sky.fireLook.map }));
    if (lit) mines.userData.light(true);
    scene.remove(bridges);
    scene.add(bridges = buildBridges(track, ground, trackStyle));
    yard?.setStyle(trackStyle);
  },
  // The next points ahead (behind, with the reverser back): thrown over the other way from how
  // the train would take them, then back, then left to the trains again.
  points: () => {
    const pts = train.nextPoints(), sw = pts?.sw;
    if (!sw || trains.some(t => t.occupies(sw)) || shunt?.occupies(sw)) return;
    if (sw.mode === 'auto') sw.first = sw.mode = pts.leg === 'straight' ? 'branch' : 'straight';
    else if (sw.mode === sw.first) { sw.mode = sw.first === 'straight' ? 'branch' : 'straight'; sw.first = null; }
    else sw.mode = 'auto';
    for (const t of trains) t.reroute();
    shunt?.reroute();
  },
  puck: async () => {
    try { $('puck').textContent = (await input.connectSpaceMouse()) || 'Connect 3D mouse'; }
    catch (e) { $('puck').textContent = `3D mouse: ${e.message || 'failed'}`; console.warn(e); }
  },
};
addEventListener('keydown', e => {
  // Typing a name, working a slider, or choosing from a list drives nothing. (A slider keeps the
  // focus once it has been moved, so Esc and G still work from there: Esc puts away whatever is
  // open over the view, the followed engine's card last, and opens the settings when nothing is.)
  const field = e.target.closest?.('input, textarea, select');
  if (field && !(field.matches('input[type=range]') && ['Escape', 'KeyG'].includes(e.code))) return;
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
  else if (e.code === 'KeyN') actions.nextTrain();
  else if (e.code === 'KeyC') actions.console();
  else if (e.code === 'KeyB') actions.whistle();
  else if (e.code === 'KeyO') actions.overdrive();
  else if (e.code === 'KeyZ') actions.danger();
  else if (e.code === 'KeyI') actions.recover();
  else if (e.code === 'KeyG') actions.card();
  else if (e.code === 'KeyU') actions.sound();
  else if (e.code === 'KeyV') actions.steam();
  else if (e.code === 'KeyY') (wagons.near(train) || shunt?.near(train) ? actions.couple : actions.uncouple)();
  else if (e.code === 'KeyJ') actions.turn();
  else if (e.code === 'KeyH') actions.scenery();
  else if (e.code === 'KeyX') actions.sprint();
  else if (e.code === 'KeyL') actions.map();
  else if (e.key === '?') actions.keys();
  else if (e.code === 'Escape') { if (view === 'scenery') actions.scenery(); else if (map.open) map.close(); else if (cards.back()) return; else if (cards.open) cards.close(); else if (ui.closeAll()) return; else if (card.open) card.hide(); else ui.settings(); }
  else if (e.code === 'BracketLeft') actions.camPrev();
  else if (e.code === 'BracketRight') actions.camNext();
});
addEventListener('keyup', e => { if (e.code === 'Space') actions.brake(false); });
// A lever by the track throws its points by hand, whatever is on them. Thrown under a moving
// train, the points split it and it comes off; under a standing one the lever is locked. A lever in a
// mine is thrown only from inside that mine (P throws the points ahead wherever the camera is).
watchLevers(renderer.domElement, camera, () => levers, sw => {
  const on = trains.filter(t => t.occupies(sw));
  if (on.some(t => Math.abs(t.speed) < 1 || !t.accidents || t.derailed)) return;
  if (sw.yard && shunt?.occupies(sw)) return;      // (a yard's own points, where its layout gives them levers)
  // Thrown over, thrown back, and at the third pull left to the trains again (the ball goes white).
  const was = sw.state;
  if (sw.mode === 'auto') sw.first = sw.mode = was === 'straight' ? 'branch' : 'straight';
  else if (sw.mode === sw.first) { sw.mode = sw.first === 'straight' ? 'branch' : 'straight'; sw.first = null; }
  else sw.mode = 'auto';
  if (sw.mode !== 'auto') sw.state = sw.mode;
  sound.clunk(sw.lever.hit.getWorldPosition(new THREE.Vector3()));
  if (sw.state !== was) for (const t of on) t.derail(sw.state === 'branch' ? 1 : -1);
  for (const t of trains) t.reroute();
  shunt?.reroute();
}, sw => leverReach(mines.userData.at(camera.position), mines.userData.at(sw.lever.hit.getWorldPosition(new THREE.Vector3()))));
// The engine cards. Every train there is, hidden ones and those on shed too, each once: the same
// engine may be on several, and a change to its card is a change to all of them.
const runners = () => [...new Set([...trains, ...(yard ? yard.engines.map(e => e.train) : [])])];
const onChange = engine => {
  giveTo(runners().map(t => t.engine), engine);
  for (const t of runners()) if (t.engine?.id === engine.id) t.name = engine.name;
  cards.refresh();
};
const frontFor = engine => cardFront(engine, { number: cardNumber(engine.id, gotCards()), state: improvementOf(engine.id) });
// The card's choice (driven voices, ?voices=off and the plain-off line are in cardVoiceLine,
// src/voices.js) is made with nothing but these arguments.
const voiceLineFor = engine => cardVoiceLine(voiceFor(engine, voices, { variant: voiceChoice(engine.drive) }), engine, voicesOn);
const card = buildCard(onChange, { voiceLineFor, frontFor });      // the followed engine's
card.node.id = 'card';
document.body.append(card.node);
// The collection (the Cards button). An engine on the line or on shed is shown as it stands there;
// any other is made for its card.
const cards = buildCards($('cards'), { ids: () => cardIds(gotCards()), frontFor,
  engineOf: id => runners().find(t => t.engine?.id === id)?.engine ?? engineFor(id),
  makeBig: onHide => buildCard(onChange, { voiceLineFor, frontFor, onHide }) });
const ui = buildUi({ camera: id => rig.setMode(id), train: i => actions.followTrain(i),
    world: id => { setSetting('world', id); history.replaceState(null, '', plainAddress(location.href)); location.reload(); },
    forget: () => {
      if (!confirm('Forget every setting, every engine\'s changed figures and everything you have found?')) return;
      forgetAll();
      renderer.setAnimationLoop(null);                       // the game stands still
      try { sound.ctx?.suspend(); } catch { /* no sound yet */ }
      const veil = document.createElement('div');
      veil.id = 'forgotten';
      veil.innerHTML = '<div class="card"><h1>All forgotten</h1><p>Your settings, changed engines and discoveries are gone.</p><button>Start new game</button></div>';
      veil.querySelector('button').addEventListener('click', () => { location.href = location.pathname; });
      document.body.append(veil);
    },
    again: () => { history.replaceState(null, '', plainAddress(location.href, ['loco', 'trains', 'long'])); location.reload(); } },
  { modes: MODES.filter(m => m.id !== 'walk' || trails.userData.ways.length), mode: () => rig.mode, trains: listed, train: () => train, worlds: WORLDS, world: scenePack?.id,
    engines: Object.entries(ROSTER).filter(([id]) => id.startsWith('train-loco-')).map(([id, e]) => ({ id, name: `${e.name} (${e.wheels})` })) });
// The map (L): a click stands the free camera over that spot, or beside a named place looking at it.
map = buildMap({ track, ground, stops: stops.filter(st => st.name), land, ways: trails.userData.ways,
    hides: seg => mines.userData.hides(seg),
    extra: [...(yardDef ? [{ name: 'Engine shed', kind: 'shed', x: yardPlace(track, yardDef).pos.x, z: yardPlace(track, yardDef).pos.z }] : []),
      ...mines.userData.mines.filter(m => m.mouths.length).map(m => ({ name: m.name, kind: 'mine', x: m.mouths[0].x, z: m.mouths[0].z })),
      ...(scenePack?.places || []).map(p => ({ name: p.name, kind: p.kind || 'place', x: p.at[0], z: -p.at[1] })), ...trails.userData.spots] }, {
  go: (x, z, place) => {
    const at = new THREE.Vector3(x, 0, z), g = ground.at(x, z);
    at.y = (g.under ? g.top : g.y) + 2;
    if (!place) { rig.teleport(new THREE.Vector3(x, at.y + 45, z + 70), at); return; }       // from the south, looking down at it
    // A place: from 70 m out on the side with more room (away from the nearest track's far side), 22 m up.
    const from = [0, 1, 2, 3, 4, 5, 6, 7].map(i => new THREE.Vector3(x + Math.sin(i * Math.PI / 4) * 70, 0, z + Math.cos(i * Math.PI / 4) * 70))
      .sort((a, b) => ground.at(b.x, b.z).dist - ground.at(a.x, a.z).dist)[0];
    const h = ground.at(from.x, from.z);
    from.y = Math.max((h.under ? h.top : h.y) + 14, at.y + 20);
    rig.teleport(from, at);
  },
  train: i => { actions.followTrain(i); if (rig.mode === 'free') rig.setMode('chase'); },
}, { trains: () => trains.filter(t => !t.hidden), train: () => train, camera: () => ({ x: camera.position.x, z: camera.position.z, heading: Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]) }) });
// A 3D mouse's buttons: the first sprints, the second steps to the next camera.
input.onSpaceMouseButton(n => { if (n === 0) actions.sprint(); else if (n === 1) actions.camNext(); });
if (params.get('card')) card.show(train.engine, { back: params.get('card') === 'back' });
// Measured voices of real engines (voices/): each of ours takes the nearest. Until they have
// loaded, and if they never do or are switched off, every engine has the plain voice.
if (voicesOn) loadVoices().then(list => { voices.push(...list); sound.setCatalogue(voices); if (card.open) card.show(train.engine); cards.refresh(); });
const desk = buildConsole({
  regulator: v => { if (shedHas()) return; train.auto = false; train.throttle = v; if (v > 0) train.brake = 0; },
  brake: v => { if (yard?.holds(train)) return; train.auto = false; train.brake = v; if (v > 0) train.throttle = 0; },
  act: name => actions[name](),
});
for (const b of document.querySelectorAll('[data-act]')) {
  const act = b.dataset.act;
  if (act === 'brake') {
    b.addEventListener('pointerdown', () => actions.brake(true));
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => train.brake && actions.brake(false));
  } else b.addEventListener('click', () => actions[act]());
}
if (!input.spaceMouseSupported()) $('puck').hidden = params.get('puck') !== 'debug', $('puck').disabled = true;
else input.reconnectSpaceMouse().then(name => { if (name) $('puck').textContent = name; }).catch(e => console.warn(e));
document.body.append(desk.node);
addEventListener('resize', frame);
setView(['console', 'scenery'].includes(params.get('view')) ? params.get('view') : 'hud');
if (params.get('menu')) ({ cam: ui.cameras, train: ui.trains, settings: ui.settings, map: () => map.toggle(), credits: ui.credits, keys: ui.keys })[params.get('menu')]?.();
if (params.get('cards')) { actions.cards(); if (params.get('cards') !== '1') cards.show(params.get('cards')); }
if (params.get('go')) { const p = map.places.find(q => q.name.toLowerCase().startsWith(params.get('go').toLowerCase())); if (p) map.places.indexOf(p) >= 0 && document.querySelectorAll('#map .places button')[map.places.indexOf(p)].click(); }

let pointsText = '', note = '', noteFor = 0;      // `note`: a line shown in place of the train's status for a few seconds
function hud() {
  const mode = MODES.find(m => m.id === rig.mode);
  $('cam').textContent = mode.label;
  $('attach').hidden = rig.mode !== 'free';
  $('attach').textContent = rig.free.attached ? 'Riding: stay put' : 'Loose: ride along';
  $('sprint').hidden = rig.mode !== 'free';
  $('sprint').classList.toggle('on', rig.sprint);
  $('look').textContent = `Track: ${trackStyle}`;
  ui.tick(performance.now());
  map.tick(performance.now());
  $('speed').textContent = bothUnits(train.speed);
  $('auto').textContent = train.auto ? 'Auto' : 'Manual';
  $('snd').textContent = sound.on ? 'Sound on' : 'Sound off';
  $('steam').hidden = !scenery?.userData.tick;
  $('steam').textContent = scenery?.userData.steam ? 'Steam on' : 'Steam off';
  $('drive').textContent = noteFor > 0 ? note : train.status;
  const inTow = (shunt?.towed(train).reduce((n, c) => n + c.vehicles.length, 0) || 0) + train.picked;
  $('uncouple').hidden = !inTow;
  const offer = wagons.near(train) || shunt?.near(train);
  $('couple').hidden = !offer;
  if (offer) $('couple').textContent = `Couple (${offer.cut.vehicles.length} wagon${offer.cut.vehicles.length === 1 ? '' : 's'} ${Math.round(offer.gapM)} m ${offer.way > 0 ? 'ahead' : 'behind'})`;
  $('turn').hidden = !train.onTable() || !!train.turning;
  $('uncouple').textContent = `Set down ${inTow} wagon${inTow === 1 ? '' : 's'}`;
  const pts = train.nextPoints();
  $('points').hidden = !pts;
  const astern = !train.auto && train.dir < 0;
  for (const b of document.querySelectorAll('[data-act="reverse"]:not(.rev)')) { b.textContent = astern ? 'In reverse' : 'Reverse'; b.classList.toggle('on', astern); }
  pointsText = pts ? `Points ${astern ? 'behind' : 'ahead'}: ${pts.sw.id} in ${pts.distance.toFixed(0)} m: ${pts.sw.says?.[pts.leg] || (pts.leg === 'straight' ? 'straight on' : 'diverging')}${pts.sw.mode === 'auto' ? ' (auto)' : ''}` : '';
  $('points').textContent = pointsText;
  updatePoints(track);
  $('train').hidden = trains.length < 2;
  $('train').textContent = `${train.name} · ${train.duty}`;
  $('od').classList.toggle('on', train.overdrive && !train.auto);
  if (params.get('puck') === 'debug') $('help').textContent = input.spaceMouseDebug();
}

// --- main loop ---------------------------------------------------------------
// ?warp=<seconds> runs the simulation ahead before the first frame (used by tests and screenshots).
// The nearest any two trains have come to each other, to show the signalling keeps them apart.
// `clashes` counts the checks at which two trains stood on the same piece of track: it must stay 0.
// The breakdown crane's work: when a train lies derailed the crane is sent to stand abeam of
// where it left the rails (on the other track if it can get there), swings its jib over, and
// the train is drawn back on. Then the crane runs on round to the works.
const part = { yaw: 0, lift: 0 }, rel = new THREE.Vector3();
// The crane's rocket: a flame out of the back of its last vehicle while it burns, and a trail of smoke.
let flame = null, wasBurning = false;
const rocketAt = {};
function rocketFlame() {
  const burning = !!crane.burning;
  // (Placed by the line and not in the vehicle: its tail end, at buffer height and a little over, pointing back along the track.)
  const at = burning || flame ? crane.frameAt(crane.s - crane.length, rocketAt) : null;
  if (burning && !flame) {
    flame = new THREE.Group();
    const cone = (r, len, colour, opacity) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, len, 10, 1, true), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.z = -len / 2; return m; };
    flame.add(cone(0.75, 10, 0xff6a10, 0.8), cone(0.42, 6, 0xfff0a0, 0.95));
    crane.group.add(flame);
  }
  if (flame) {
    flame.visible = burning;
    if (burning) { flame.position.copy(at.pos).addScaledVector(THREE.Object3D.DEFAULT_UP, 1.5); flame.lookAt(rel.copy(flame.position).add(at.tan)); }
    if (burning) flame.scale.set(1, 1, 0.8 + 0.35 * Math.abs(Math.sin(crane.s * 0.9)));      // (it flickers with the distance run, not the clock)
  }
  if (burning && crane.smoke) {
    const p = rel.copy(at.pos).addScaledVector(at.tan, -10); p.y += 1.5;
    for (let i = 0; i < 2; i++) crane.smoke.emit(p, { x: Math.random() - 0.5, y: 0.6 + Math.random(), z: Math.random() - 0.5 }, 1.2, 9, 5, 0.5, 0.92);
  }
  if (burning && !wasBurning) sound.rocket?.(at.pos);
  wasBurning = burning;
}
function breakdown(dt) {
  if (!crane) return;
  rocketFlame();
  let job = crane.errand;
  // The queue: every train lying off the rails and not yet being lifted, the longest there first (the yard rights its own, and one on narrow track is the player's to put back).
  const queue = trains.filter(t => t.derailed && t.derailed.v === 0 && !t.derailed.lift && !t.derailed.selfRight && t.inCranesReach).sort((a, b) => b.derailed.t - a.derailed.t);
  if (job && !queue.includes(job.train) && !job.train.derailed?.lift) job = null;      // put back by the player, or gone: the job is dropped below
  // Another wreck lying across its road to this one is the one it does first.
  let first = queue[0];
  if (job && !job.arrived && crane.waiting && crane._blocker !== job.train && queue.includes(crane._blocker)) { first = crane._blocker; job = null; }
  // What each waits to hear: how long the crane will be, or its place in the queue.
  queue.forEach((t, i) => {
    if (job?.train === t) {
      if ((job.askIn = (job.askIn || 0) - dt) <= 0) { job.askIn = 1; job.dist = crane.errandDistance(); }      // (asked once a second: it is a search of the line)
      const d = job.dist;
      const s = d === null ? null : d / 27 + 8;                     // (about what it makes with its starting and stopping)
      t.rescue = job.far ? `${crane.name}'s gang walking up` : job.arrived ? `${crane.name} is here` : s === null ? `${crane.name} is coming` : s < 50 ? `${crane.name} under a minute away` : `${crane.name} about ${Math.round(s / 60)} min away`;
    } else { const n = queue.filter(x => x !== job?.train).indexOf(t) + (job ? 2 : 1); t.rescue = `${['', 'next', 'second', 'third', 'fourth'][n] || n + 'th'} in the queue for ${crane.name}`; }
    if (t.selfRecovers) t.rescue += ' · press I to put it back';
  });
  // While the crane is on its way, the trains give it the road: none takes a section on its way ahead.
  const road = crane.hurrying ? new Set(crane.path.slice(crane._at(crane.s)).map(e => e.seg.block).filter(Boolean)) : null;
  for (const t of trains) t.giveWay = road && t !== crane ? { road, crane } : null;
  if (!job) {
    const wreck = first;
    if (crane.errand) { crane.errand = null; crane.reroute(); }      // the job it had is no more: on to the next, or home
    if (wreck) {
      // (It makes for the middle of a wreck, but for the engine of a train that is only off the rails: that is the end that is off.)
      const mid = wreck.derailed.minor ? Math.min(wreck.length, wreck.vehicles[0].userData.length || 10) / 2 : wreck.length / 2;
      crane.errand = { train: wreck, pos: wreck.frameAt(wreck.s - mid).pos.clone(), stop: { name: 'the derailment' }, arrived: false, work: 0 };
      crane.dwell = 0;
      crane.served = null;          // so it calls at the works again when it gets back
      crane.reroute();
    }
  } else if (job.arrived && (job.work += dt) > (job.far ? 30 : 6)) job.train.derailed.lift = true;   // (far: its gang had to walk)
  const gear = crane.lead.userData.crane;
  if (!gear) return;
  let yaw = 0, lift = 0;
  if (job?.arrived && !job.far) {
    // Which side the work is on: the jib swings out over it, or stays ahead if it is on this track.
    const z = rel.copy(job.pos).sub(crane.lead.position).applyQuaternion(crane.lead.quaternion.clone().invert()).z;
    yaw = Math.abs(z) < 2 ? 0 : z > 0 ? -Math.PI / 2 : Math.PI / 2;
    lift = 0.3 + 0.25 * Math.min(1, Math.max(0, job.work - 6) / 5);
  }
  const k = Math.min(1, dt * 0.9);
  part.yaw += (yaw - part.yaw) * k; part.lift += (lift - part.lift) * k;
  gear.slew.rotation.y = part.yaw;
  gear.jib.rotation.x = -part.lift;
}

let closest = Infinity, clashes = 0, clashed = null;       // clashed: who first, and where
const under = t => { const set = new Set(); for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) { set.add(t.path[i].seg); if (t.path[i].seg.crossing) set.add(t.path[i].seg.crossing); } return set; };
function gap() {
  const on = trains.map(under);
  for (let i = 0; i < trains.length; i++) for (let j = i + 1; j < trains.length; j++) for (const seg of on[i]) if (on[j].has(seg)) { if (!clashes++) clashed = `${trains[i].name} (${trains[i].duty}: ${trains[i].status}) and ${trains[j].name} (${trains[j].duty}: ${trains[j].status}) on ${seg.piece}${seg.sw ? ' ' + seg.sw.id : ''}, block ${seg.block?.id} owned by ${seg.block?.owner?.name}; they hold ${[trains[i], trains[j]].map(t => [...t.owned].map(b => b.id).join(' ') + (t.unsignalled ? ' (unsignalled)' : '') + (t.auto ? '' : ' (driven)') + ' v=' + t.speed.toFixed(1) + ' s=' + t.s.toFixed(0) + ' len=' + t.length.toFixed(0) + ' path ' + t.path[0].s0.toFixed(0) + '..' + ' at ' + t.lead.position.x.toFixed(0) + ',' + t.lead.position.z.toFixed(0) + ' on ' + [...under(t)].map(g => g.block?.id).filter((v, k, l) => l.indexOf(v) === k).join('>')).join(' | ')} seg at ${seg.x.toFixed(0)},${(-seg.y).toFixed(0)}`; break; }
  for (let i = 0; i < trains.length; i++) for (let j = i + 1; j < trains.length; j++) {
    for (const a of trains[i].vehicles) for (const b of trains[j].vehicles) closest = Math.min(closest, a.position.distanceTo(b.position));
  }
}
if (Number(params.get('warp'))) await stage(0.96, `Running the clocks on ${params.get('warp')} s`);
// (Also `game.run(seconds)`, for a script in the page: tools/page-eval.sh.)
// A train taken past a signal at danger has nothing to stop it: if it comes up against another, it is off the rails.
function struck() {
  for (const t of trains) if (t.danger && !t.derailed && Math.abs(t.speed) > 0.5) {
    // (On the same piece of track, or one that crosses it: a train on the next line is only passing.)
    const mine = under(t);
    const hit = trains.find(o => o !== t && [...under(o)].some(seg => mine.has(seg)) && o.vehicles.some(b => t.vehicles.some(a => a.position.distanceTo(b.position) < 7)));
    if (hit) { t.derail(Math.sin(t.s) > 0 ? 1 : -1); if (t.derailed) t.derailed.into = hit.name; t.danger = false; t.dangerIn.clear(); }
  }
}
const runOn = seconds => { for (let t = seconds; t > 0; t -= 0.05) { for (const tr of trains) tr.update(0.05); struck(); breakdown(0.05); yard?.update(0.05); shunt?.meet(0.05, trains); shunt?.update(0.05); wagons.meet(0.05, trains); wagons.update(0.05); gap(); } };
runOn(Number(params.get('warp') || 0));
if (yard) for (const e of yard.engines) e.train.smoke = smoke;
if (shunt?.engine) shunt.engine.smoke = smoke;
for (const t of trains) t.smoke = smoke;   // only now, so a warp does not leave a trail of old puffs
train = followed;
window.game = { camera, renderer, scene, sound, get mines() { return { ...mines.userData, light: lightMines }; }, get train() { return train; }, trains, rig, stops, track, smoke, scenery, yard, shunt, wagons, meetings, card, run: runOn, listed, follow: i => actions.followTrain(i), get clashes() { return clashes; } };

// Dev: ?hide=scenery,track,terrain,trains,stops,signals,yard leaves those out of the picture, to see what each costs.
for (const name of hidden) {
  const what = { scenery: [scenery], track: [trackMesh, levers, tunnels, mines, bridges], terrain: [terrain], trains: [...trains.map(t => t.group), shunt?.group], stops: stops.map(st => st.object), signals: [signals], yard: [yard?.group] }[name] || [];
  for (const o of what) if (o) o.visible = false;
}
await stage(1, null);
console.info(`loaded: ${loading.rows.map(r => `${r.name} ${r.s.toFixed(1)} s`).join(', ')}`);
if (fresh.items.length && !navigator.webdriver && params.get('hold') !== 'loading') {
  const go = document.createElement('button');
  go.textContent = 'Start'; go.className = 'go';
  $('loading').querySelector('.card').append(go);
  go.focus();
  await new Promise(done => { go.addEventListener('click', done); addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') done(); }); });
}
if (params.get('hold') !== 'loading') $('loading').remove();
const timer = new THREE.Timer();
let frames = 0, cost = 0;
const farTrains = params.get('lod') !== 'off';
renderer.setAnimationLoop(() => {
  timer.update();
  const dt = params.has('step') ? Number(params.get('step')) : Math.min(timer.getDelta(), 0.1);   // ?step= holds the world still
  for (const t of trains) t.update(dt);
  struck();
  for (const t of trains) if (t.hidden && Math.min(t.lead.position.distanceTo(camera.position), t.lead.position.distanceTo(train.lead.position)) < FIND_M) {
    markFound(t.hidden); t.hidden = false;
    cards.refresh();
    note = `You have found ${t.name}. It is yours to drive: pick it from the train list. From now on it lives at the engine shed.`; noteFor = 14;
  }
  breakdown(dt);
  yard?.update(dt);
  tables.update();
  shunt?.meet(dt, trains);
  shunt?.update(dt);
  wagons.meet(dt, trains);
  wagons.update(dt);
  noteFor -= dt;
  { const s = shunt?.said || wagons.said; if (s) { note = s; noteFor = 5; } }
  updateLevers(track, dt);
  sound.update(dt, trains, camera);
  if (signalsAs() !== signalsStyle) {             // the player chose the other kind on the panel
    const shown = signals.visible;
    scene.remove(signals);
    signals = buildSignals(track, ground, yard ? yard.roads.map(r => r.seg) : [], signalsStyle = signalsAs());
    signals.visible = shown;
    scene.add(signals);
  }
  updateSignals(track, dt);
  rig.update(dt);
  if (view === 'console') desk.update(train, { name: train.name, points: pointsText, several: trains.length > 1 }, dt);
  smoke.update(dt, renderer);
  terrain.userData.tick?.(dt);   // ripples on the water
  scenery?.userData.tick?.(dt, smoke);   // flywheels turning and chimneys smoking
  if (settings.hour !== hourSet) hour = hourSet = settings.hour;   // the player moved the clock on the panel
  hour = advance(hour, dt, dayMin());
  if ((glowT -= dt) <= 0) { glowT = 5; sky.collect(scene); }       // lamps and fires in models that have come since
  // In a mine the light goes by how deep the camera is; anywhere else `look` is the day's own.
  const day = daylight(hour), look = underground(day, mines.userData.depth(camera.position), mines.userData.lit(camera.position));
  scene.fog.near = look.fogNear ?? HAZE.near; scene.fog.far = look.fogFar ?? HAZE.far;
  mines.userData.update(dt, camera, day);
  sky.update(look, train.lead.position, camera, dt);
  sky.trainLamps(trains, train);   // the shadow box stays centred on the train
  renderer.toneMappingExposure = 1 + 0.5 * look.dark;   // eyes used to the dark
  smoke.uniforms.light.value = 0.3 + 0.7 * Math.min(1, look.hemiPower / 0.9 * (0.35 + 0.65 * look.sky));
  trackMesh.userData.cull?.(camera);      // and the line itself, patch by patch
  scenery?.userData.cull?.(camera);       // scenery out of sight or too far off to make out is not drawn
  // A vehicle far off is drawn from its lighter stand-in (?lod=off: never).
  if (farTrains) for (const t of [...trains, ...wagons.cuts]) for (const v of t.vehicles) {
    const lod = v.userData.far;
    if (!lod) continue;
    const d = v.position.distanceTo(camera.position), far = d > (lod.visible ? FAR_M * 0.9 : FAR_M);
    if (far !== lod.visible) { lod.visible = far; v.userData.model.visible = !far; }
  }
  const t0 = performance.now();
  renderer.render(scene, camera);
  cost += (performance.now() - t0 - cost) * 0.05;       // what drawing a frame costs the processor, smoothed
  if (frames % 6 === 0) hud();
  if (skyReady && ++frames === Number(params.get('frames') || 20) && params.get('shot')) {
    gap();
    const state = { world: (scenePack || wild)?.grown, lapM: Math.round(track.lapM), yard: shunt?.engine && { pilot: shunt.engine.status, tow: shunt.towed(train).map(c => c.vehicles.length), booked: shunt.booked?.name || null, roads: shunt.net.sidings.map(i => shunt.net.roads[i].cut?.vehicles.length || 0) }, render: { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, drawMs: +cost.toFixed(2) }, closestM: Math.round(closest), clashes, clashed, trains: trains.map(t => ({ name: t.name, s: Math.round(t.s), sExact: t.s, kmh: Math.round(t.speed * 3.6), speedExact: t.speed, duty: t.duty, status: t.status, express: t.express, derailed: !!t.derailed, holds: t.holds || 0, blocks: [...t.owned].map(b => b.id) })), signals: track.signals.map(x => x.aspect[0]).join(''), scenery: scenery?.userData, points: Object.fromEntries(track.switches.map(x => [x.id, x.state])), spinning: train.vehicles.map(v => v.userData.wheels?.length || 0), wheelAngle: train.vehicles[1]?.userData.wheels?.[0]?.node.rotation.x, gear: (() => { const u = train.lead.userData; return [...(u.wheels || []).map(w => w.node), ...(u.rods || []).flatMap(r => [r.node, r.crosshead, r.link]), ...(u.trucks || []).flatMap(t => t.nodes.map(n => n.node))].filter(Boolean).map(n => [n.name, ...n.position.toArray(), ...n.rotation.toArray()].map(x => typeof x === 'string' ? x : +x.toFixed(6))); })(), machine: { ...train.machine }, parts: (train.lead.userData.moving || []).map(p => +(p.at || 0).toFixed(3)), s: train.s, speed: train.speed, status: train.status, service: train.service, cam: rig.mode, view: (() => { const p = train.lead.getWorldPosition(new THREE.Vector3()), off = p.clone().sub(camera.position), ndc = p.clone().project(camera), dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion); return { distanceM: +off.length().toFixed(4), x: +((ndc.x + 1) / 2).toFixed(4), y: +((1 - ndc.y) / 2).toFixed(4), inFront: off.dot(dir) > 0 }; })(), clock: clock(hour), dark: +look.dark.toFixed(2) };
    renderer.domElement.toBlob(async png => {   // same tick as the render, so the buffer is still valid
      await fetch(`/scratch/shots/${params.get('shot')}.png`, { method: 'PUT', body: png });
      await fetch(`/scratch/shots/${params.get('shot')}.done`, { method: 'PUT', body: JSON.stringify(state) });
    });
  }
});
