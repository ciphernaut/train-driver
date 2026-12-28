// Runs a layout's trains with nothing drawn, to prove the railway: do any two stand on the same
// track, and does every service call where it should?
// Usage: node tools/run-world.mjs <scene pack id|default> <seconds> [trains]
// Prints { clashes, clashed, calls, derailed, wagons, met } as JSON (`wagons`: the cuts standing on plain track at
// the end; `met`: the meetings with them); exits 1 if there was a clash. `trains` is how
// many, as the game's ?trains= (all the layout names, or two).
//
// Vehicles are empty groups with the length and weight of their packs, and stops have their
// packs' length. The shunting yard works, as in the game. Left out: the breakdown crane (a
// derailed train lies where it is), the engine shed, and the land, so signals may stand in a
// tunnel or on a bridge where the game would keep them off.
import fs from 'node:fs';
import * as THREE from 'three';
import { buildTrack } from '../src/world.js';
import { locate } from '../src/layout.js';
import { buildBlocks } from '../src/signals.js';
import { buildStop } from '../src/stops.js';
import { Train, placeholderLoco } from '../src/train.js';
import { shuntNet, buildShunt } from '../src/shunt.js';
import { buildWagons } from '../src/wagons.js';
import { engineFor, trailingT } from '../src/roster.js';
import { planFleet, WAGONS } from '../src/fleet.js';
import { sceneLayout } from './scene-layout.mjs';

const STEP = 0.05;           // s, the step of the game's own ?warp=
const CUTS = [[0, 1, 2], [3, 4], [5, 6, 7], [4, 0]];   // the yard's own wagons, as in src/main.js

function manifest(id) {
  try { return JSON.parse(fs.readFileSync(new URL(`../packs/${id}/manifest.json`, import.meta.url), 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return null; throw e; }
}

/** A stand-in for the first of these packs there is (or for a manifest given in place of an id): its length and weight, nothing to see. */
function vehicle(ids) {
  const meta = ids.map(id => (typeof id === 'string' ? manifest(id) : id)).find(Boolean), v = new THREE.Group();
  const lengthM = meta?.train?.lengthM || 19.6;                // (the game's placeholder coach)
  Object.assign(v.userData, { length: lengthM, meta, weightT: trailingT(meta?.id, lengthM) });
  return v;
}

/** The same numbers every run, so that a clash can be found again. */
function seeded(n) {
  return () => { n = n + 0x6D2B79F5 | 0; let t = Math.imul(n ^ n >>> 15, 1 | n); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

/**
 * Run trains round a layout. `trains`: [{ name, service, locos, rake, label = 'start', alongM = 0 }],
 * as planFleet in src/fleet.js gives them (packs by id, or a manifest for a vehicle there is no pack of; each starts with its front that far beyond the label). `points`: { [name]: 'straight'|'branch' }
 * sets points by hand. A train's `hand(train, seconds)` is called before every step: the player's hand
 * (set `auto`, `throttle`, `brake`, `dir`). Gives how many checks found two trains on one piece of track (one a
 * second), who first, the calls at each stop by service, the names of trains that came off, and
 * `visited`: for each train, the labelled pieces it stood on and the way it went through each set
 * of points ("highIn.branch"); `wagons`: [{ vehicles, hidden, blocks: [ids] }], one for each cut of wagons standing on
 * plain track at the end (a layout's `standing`, and what was set down); and `met`: [{ kind, by, into, kmh }], the meetings with them.
 */
export async function runWorld({ layout, trains: fleet, seconds, points = {} }) {
  const track = buildTrack(layout);
  const stops = await Promise.all(layout.stops.map(async def => {
    const pack = def.id && manifest(def.id), stop = await buildStop(track, { ...def, id: undefined });   // drawn as the plain stand-in
    if (pack?.stop?.lengthM) stop.lengthM = pack.stop.lengthM;
    return stop;
  }));
  const random = Math.random;
  const chances = Math.random = seeded(7);
  try {
    for (const [name, mode] of Object.entries(points)) {
      const sw = track.switches.find(x => x.id === name);
      if (!sw || !['straight', 'branch'].includes(mode)) throw new Error(`cannot set points "${name}" to "${mode}"`);
      sw.mode = mode;
    }
    buildBlocks(track, locate(track, 'start'), stops.map(st => ({ pos: st.pos, radius: st.lengthM / 2 + 20 })));
    const shunt = layout.shunt ? buildShunt(shuntNet(track, layout.shunt)) : null;
    if (shunt) {
      if (layout.shunt.pilot !== false) shunt.addEngine(placeholderLoco());
      for (const cut of CUTS) shunt.addCut(cut.map(i => vehicle([WAGONS[i]])));
    }
    Math.random = random;                 // (three.js names every object it makes by chance: these must not use up the yard's)
    const met = [], wagons = buildWagons(track, { shunt, onMeet: m => met.push({ kind: m.kind, by: m.by.name, into: m.into.name, kmh: Math.round(m.speed * 3.6) }) });
    for (const def of layout.standing || []) wagons.stand(def.rake.map(id => vehicle([id])), locate(track, def.at, def.alongM || 0), def);
    Math.random = chances;
    const calls = {};
    const trains = fleet.map(({ name, service, locos, rake, label = 'start', alongM = 0, facing = 1, hand, waits }) => {
      const t = new Train(track, [locos, ...rake.map(id => [id, 'train-coach-teak'])].map(vehicle), stops);
      t.engine = engineFor(t.vehicles[0].userData.meta?.id || 'none');
      t.name = name || t.engine.name;
      t.service = t.usual = service;
      t.hand = hand;
      if (waits) { t.waits = service; t.parked = true; }
      let trips = 0;
      t.onCall = stop => {
        const at = calls[stop.name] ||= {};
        at[t.service] = (at[t.service] || 0) + 1;
        // Exchanging wagons in the yard after every third call, as in src/main.js.
        if (!shunt || service !== (layout.shunt.service || 'freight')) return;
        if (stop.type === 'yard') shunt.receive(t);
        else if (++trips % 3 === 0 && shunt.book(t)) t.service = 'trip';
      };
      { const loc = locate(track, label, alongM); t.place(facing < 0 ? { ...loc, dir: -loc.dir } : loc); }      // facing -1: against the way the line is laid
      return t;
    });
    for (const t of trains) t.update(0);          // take up their blocks before anything moves
    const under = t => { const on = new Set(); for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) { on.add(t.path[i].seg); if (t.path[i].seg.crossing) on.add(t.path[i].seg.crossing); } return on; };
    const say = t => `${t.name} (${t.service}: ${t.status})`;
    const derailed = new Set();
    // Where each train has been: the labelled pieces it stood on, and which way through each set of points.
    const named = new Map(Object.entries(track.labels || {}).map(([label, at]) => [at.at.seg, label]));
    const mark = seg => (seg.sw ? `${seg.sw.id}.${seg.leg}` : named.get(seg));
    const visited = Object.fromEntries(trains.map(t => [t.name, new Set()]));
    let clashes = 0, clashed = null;
    const check = when => {
      const on = trains.map(under);
      for (const [i, t] of trains.entries()) for (const seg of on[i]) { const m = mark(seg); if (m) visited[t.name].add(m); }
      for (let i = 0; i < trains.length; i++) for (let j = i + 1; j < trains.length; j++) {
        const seg = [...on[i]].find(x => on[j].has(x));
        if (!seg) continue;
        if (!clashes++) clashed = `${say(trains[i])} and ${say(trains[j])} on ${seg.piece}${seg.sw ? ` ${seg.sw.id}` : ''}, block ${seg.block?.id}, after ${Math.round(when)} s`;
      }
      for (const t of trains) if (t.derailed) derailed.add(t.name);
    };
    check(0);
    for (let n = 1, steps = Math.round(seconds / STEP); n <= steps; n++) {
      for (const t of trains) { t.hand?.(t, n * STEP); t.update(STEP); }
      shunt?.meet(STEP, trains);
      shunt?.update(STEP);
      wagons.meet(STEP, trains);
      wagons.update(STEP);
      if (n % 20 === 0 || n === steps) check(n * STEP);
    }
    return { clashes, clashed, calls, ends: trains.map(t => ({ name: t.name, s: Math.round(t.s), kmh: Math.round(t.speed * 3.6) || 0, status: t.status, red: t._red === Infinity ? null : Math.round(t._red), blocker: t._blocker?.name || null })), derailed: [...derailed], visited: Object.fromEntries(Object.entries(visited).map(([k, v]) => [k, [...v]])),
      wagons: wagons.cuts.map(c => ({ vehicles: c.vehicles.length, hidden: c.hidden, blocks: [...new Set(c.standsOn().map(s => s.block?.id).filter(x => x !== undefined))] })), met };
  } finally { Math.random = random; }
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === import.meta.filename) {
  const [id, secs, count = ''] = process.argv.slice(2), seconds = Number(secs);
  if (!id || !(seconds > 0)) { console.error('Usage: node tools/run-world.mjs <scene pack id|default> <seconds> [trains]'); process.exit(2); }
  const layout = sceneLayout(id), lapM = buildTrack(layout).lapM;
  const trains = planFleet(layout, new URLSearchParams({ trains: count }), lapM);
  const run = await runWorld({ layout, trains, seconds });
  console.log(JSON.stringify(run, null, 2));
  if (run.clashes) process.exitCode = 1;
}
