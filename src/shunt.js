// The shunting yard: a headshunt, a ladder of points and a fan of sidings ending at buffer
// stops, where a tank engine sorts cuts of wagons from one road to another. Like the engine
// shed (yard.js) it has rails of its own, not joined to the running lines, so it touches
// neither the signalling nor the trains out on the line. It is laid from the ordinary pieces.
//
// A layout asks for one with  shunt: { at: 'label', alongM, offsetM }: where the buffer stops
// of the headshunt stand; the yard runs on from there the way the line runs, and fans out to
// the left. Coupling is by standing buffer to buffer: a cut moves when the engine moves.
import * as THREE from 'three';
import { compile, locate } from './layout.js';
import { segFrame, buildTrackMesh, updatePoints } from './world.js';
import { Train } from './train.js';

const YARD = {
  runs: [
    { pieces: 'BUF@b:root S16*12 SW144L:p1 S16*26 BUF' },
    { from: 'p1.branch', pieces: 'RS144R SW144L:p2 S16*20 BUF' },
    { from: 'p2.branch', pieces: 'RS144R SW144L:p3 S16*14 BUF' },
    { from: 'p3.branch', pieces: 'RS144R S16*11 BUF' },
  ],
  stops: [],
};
const LADDER = ['p1', 'p2', 'p3'];
const PACE = 4.5;          // m/s: shunting speed
const GAP = 0.6;           // buffers to buffers

/** The yard's own network, set down where the layout asks: pass its segments to makeGround too. */
export function shuntNet(track, def) {
  const net = compile(YARD, { centre: false });
  if (net.open.length || net.misses.length) throw new Error('the shunting yard does not close');
  const loc = locate(track, def.at, def.alongM || 0), f = segFrame(loc.seg, loc.d, loc.dir, {});
  const o = f.pos.clone().addScaledVector(f.side, def.offsetM || 0), th = Math.atan2(-f.tan.z, f.tan.x);
  const c = Math.cos(th), s = Math.sin(th);
  for (const it of [...net.segments, ...net.switches]) {
    const { x, y } = it;
    it.x = o.x + x * c - y * s; it.y = -o.z + x * s + y * c; it.th += th;
  }
  // How far each end of every segment is from the headshunt's buffers: the yard is a tree, so
  // that one number, `u`, says where anything is and which way is further in.
  const root = net.labels.root.paths.b[0];
  root.u = [root.len, 0];
  const todo = [[root, 0]];
  while (todo.length) {
    const [seg, end] = todo.pop();
    for (const c of seg.ends[end]) {
      if (c.seg.u) continue;
      c.seg.u = c.end === 0 ? [seg.u[end], seg.u[end] + c.seg.len] : [seg.u[end] + c.seg.len, seg.u[end]];
      todo.push([c.seg, 1 - c.end]);
    }
  }
  const sw = id => net.switches.find(x => x.id === id);
  // The roads: road r is reached with the first r points of the ladder set for the branch.
  net.roads = LADDER.map((_, r) => r).concat(LADDER.length).map(r => {
    const set = LADDER.map((id, i) => (i < r ? 'branch' : 'straight'));
    const segs = [root];
    for (let seg = root, end = 0; ;) {
      const on = seg.ends[end];
      if (!on.length) break;
      const c = on.length === 1 ? on[0] : on.find(x => x.seg.leg === set[LADDER.indexOf(x.seg.sw.id)]);
      segs.push(c.seg); seg = c.seg; end = 1 - c.end;
    }
    return { set, segs, end: Math.max(...segs.at(-1).u), cut: null };
  });
  net.toe = Math.min(...sw('p1').legs.straight[0].u);
  net.setRoad = r => LADDER.forEach((id, i) => { sw(id).mode = sw(id).state = net.roads[r].set[i]; });
  /** Where on road r a point u metres from the headshunt's buffers is: { seg, d, dir } facing further in. */
  net.spot = (r, u) => {
    const seg = net.roads[r].segs.find(x => Math.min(...x.u) <= u && u <= Math.max(...x.u)) || net.roads[r].segs.at(-1);
    const dir = seg.u[1] > seg.u[0] ? 1 : -1;
    return { seg, d: THREE.MathUtils.clamp(dir > 0 ? u - seg.u[0] : seg.u[0] - u, 0, seg.len), dir };
  };
  return net;
}

export function buildShunt(net, style = 'real') {
  const group = new THREE.Group();
  let rails = null;
  const lay = look => { if (rails) group.remove(rails); group.add(rails = buildTrackMesh(net, look)); for (const s of net.switches) s.shown = null; };
  lay(style);

  const front = t => {                             // a train's front, as distance from the headshunt's buffers
    const e = t.path[t._at(t.s)], d = THREE.MathUtils.clamp(t.s - e.s0, 0, e.seg.len), along = e.dir > 0 ? d : e.seg.len - d;
    return e.seg.u[0] + (e.seg.u[1] - e.seg.u[0]) * along / e.seg.len;
  };
  const stand = (vehicles, r, u, extra) => {       // put vehicles on road r with their front at u
    const t = new Train(net, vehicles, []);
    Object.assign(t, { auto: false, accidents: false, ...extra });
    net.setRoad(r);
    t.place(net.spot(r, u));
    t.update(0);
    group.add(t.group);
    return t;
  };
  let engine = null;
  const cuts = [];
  /** Stand a cut of wagons on the next road that is free (one road is always left empty). */
  function addCut(vehicles) {
    const r = [0, 1, 3, 2].find(i => !net.roads[i].cut);
    if (r === undefined || cuts.length >= net.roads.length - 1) return false;
    const road = net.roads[r], t = stand(vehicles, r, road.end - 4 - 6 * r, { name: 'wagons', status: 'standing' });
    road.cut = t; t.road = r;
    cuts.push(t);
    return true;
  }
  /** The shunting engine, standing in the headshunt. False if it and a cut would not fit there. */
  function addEngine(vehicle, smoke = null) {
    if (engine || vehicle.userData.length + 36 > net.toe) return false;
    engine = stand([vehicle], 0, 3 + vehicle.userData.length, { smoke, name: 'Yard pilot', duty: 'shunting', status: 'waiting in the headshunt' });
    return true;
  }

  let job = null, wait = 8;
  // Run these trains together until `left` metres (forwards positive) are made up; true once there.
  const run = (movers, left, dt) => {
    const lead = movers[0], want = Math.sign(left) * Math.min(PACE, Math.sqrt(2 * 0.3 * Math.abs(left)) + 0.05);
    const v = Math.abs(left) < 0.05 ? 0 : THREE.MathUtils.clamp(want, lead.speed - 0.6 * dt, lead.speed + 0.35 * dt);
    // The regulator is shut while the train is moved (so every vehicle moves alike) and shown open after.
    for (const t of movers) { const say = t.status; t.dir = v < 0 ? -1 : 1; t.speed = v; t.throttle = 0; t.brake = v === 0 ? 1 : 0; t.update(dt); t.speed = v; t.status = say; }
    engine.throttle = v === 0 ? 0 : 0.35;
    return v === 0;
  };
  function update(dt) {
    updatePoints(net);
    if (!engine) return;
    if (!job) {
      engine.speed = 0; engine.update(dt); engine.status = 'waiting in the headshunt';
      if ((wait -= dt) > 0 || !cuts.length) return;
      const cut = cuts[Math.floor(Math.random() * cuts.length)];
      const free = net.roads.map((_, i) => i).filter(i => !net.roads[i].cut);
      job = { cut, from: cut.road, to: free[Math.floor(Math.random() * free.length)], step: 'fetch' };
      net.setRoad(job.from);
      engine.reroute();
      engine.status = `fetching wagons from road ${job.from + 1}`;
    }
    const { cut } = job;
    if (job.step === 'fetch') {
      if (run([engine], front(cut) - cut.length - GAP - front(engine), dt)) { job.step = 'draw'; engine.status = 'drawing back into the headshunt'; }
    } else if (job.step === 'draw') {
      if (run([engine, cut], net.toe - 2 - front(cut), dt)) {
        net.roads[job.from].cut = null;
        net.setRoad(job.to);
        engine.reroute(); cut.reroute();
        job.step = 'push'; job.aim = net.roads[job.to].end - 3 - Math.random() * 12;
        engine.status = `propelling wagons into road ${job.to + 1}`;
      }
    } else if (job.step === 'push') {
      if (run([engine, cut], job.aim - front(cut), dt)) {
        net.roads[job.to].cut = cut; cut.road = job.to;
        job.step = 'back'; engine.status = 'running back to the headshunt';
      }
    } else if (run([engine], 3 + engine.length - front(engine), dt)) {
      engine.status = 'waiting in the headshunt';
      job = null; wait = 15 + Math.random() * 25;
    }
  }
  return { group, net, cuts, update, addCut, addEngine, setStyle: lay, get engine() { return engine; }, get job() { return job; }, hurry() { wait = 0; }, front };
}
