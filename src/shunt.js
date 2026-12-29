// The shunting yard: sidings ending at buffer stops, reached over a ladder of points, where a
// tank engine (the pilot) sorts cuts of wagons from one road to another; and, if the layout has
// one, a reception road running through the yard, where a goods train on a trip stands while
// the pilot takes wagons off its tail and puts others on. The yard's track is part of the
// layout but holds no blocks (the compiler marks it `yard`), so the shunting touches neither
// the signalling nor the trains out on the line.
//
// A layout asks for one with  shunt: { root: 'label' }: the labelled piece is where the yard
// begins (and `far: [labels]` names the points of a second ladder at the sidings' far end, if
// they have one). Every way on from there through facing points is a road: a siding if it ends at
// buffers, the reception road if it ends at points trailing back into the line. Where anything
// stands is its distance `u` from the root (the yard is a tree, so one number does).
//
// The pilot moves a cut by standing buffer to buffer with it; wagons taken off a goods train
// or put on one are really uncoupled and coupled (Train.split and Train.join).
//
// A train under the player's hand can come into the yard too. Meeting anything there at more
// than a walking pace is an accident: both come off, and the yard gang has them back on in a
// minute and a half (the breakdown crane is not sent). Slower, it buffers up, and a cut of
// wagons couples to it and goes where it goes until set down: in an empty siding (`setDown`), or
// out on the line, where they are the yard's no longer (`letGo`; src/wagons.js has them then).
// The pilot stands still while a driven train is in the yard.
import * as THREE from 'three';
import { Train } from './train.js';
import { MEET } from './couple.js';

const PACE = 5.5;          // m/s: shunting speed with wagons
const LIGHT = 8.5;           // m/s: the pilot running by itself
const CUT_MAX = 37;        // the longest cut the pilot handles, m: it and the engine must fit the neck
const FAR_CLEAR = 16;       // m: a siding with a ladder at its far end is clear of it this far short of the points (a siding curve is 13.8 m)

/** Find the yard in the track network: its roads, and how to set the points for one. */
export function shuntNet(track, def) {
  const net = { track, switches: track.switches.filter(x => x.yard) };
  const at = track.labels[def.root].at, root = at.seg, far = at.dir > 0 ? 1 : 0;
  root.u = far ? [0, root.len] : [root.len, 0];
  const todo = [[root, far]];
  while (todo.length) {
    const [seg, end] = todo.pop();
    for (const c of seg.ends[end]) {
      if (c.seg.u || !c.seg.yard) continue;
      c.seg.u = c.end === 0 ? [seg.u[end], seg.u[end] + c.seg.len] : [seg.u[end] + c.seg.len, seg.u[end]];
      todo.push([c.seg, 1 - c.end]);
    }
  }
  // The roads: every way through the points, the straight way first.
  net.roads = [];
  // (A siding may run on through a second ladder, met heel first, to a headshunt: then the
  // road is the siding as far as those points, `open` says so, and nothing is stood beyond. The
  // headshunt may end at buffers or run on, through points of its own or none, into the line:
  // the road is a siding all the same.)
  const walk = (seg, end, segs, set, far = null) => {
    for (;;) {
      const on = seg.ends[end].filter(c => c.seg.yard);
      if (!on.length) {
        const through = seg.ends[end].length > 0;          // it runs on into the line
        if (!through && seg.piece !== 'BUF') throw new Error('shunt: a road ends neither at buffers nor in the line');
        net.roads.push({ set, segs: far ? far.segs : segs, end: far ? far.end : Math.max(...seg.u), through: through && !far, open: !!far, cut: null });
        return;
      }
      if (on.length > 1 && far) { net.roads.push({ set, segs: far.segs, end: far.end, through: false, open: true, cut: null }); return; }
      // (Other points met heel first are where a way in joins a road, `join`: the road runs on through them.)
      if (on.length === 1 && on[0].seg.sw && on[0].seg.sw !== seg.sw && !far && !(def.join || []).includes(on[0].seg.sw.id)) far = { segs: [...segs], end: Math.max(...seg.u) - FAR_CLEAR };
      if (on.length > 1) {
        for (const leg of ['straight', 'branch']) {
          const c = on.find(x => x.seg.leg === leg);
          walk(c.seg, 1 - c.end, [...segs, c.seg], [...set, [c.seg.sw, leg]], far);
        }
        return;
      }
      seg = on[0].seg; end = 1 - on[0].end; segs.push(seg);
    }
  };
  walk(root, far, [root], []);
  net.sidings = net.roads.map((r, i) => i).filter(i => !net.roads[i].through);
  net.reception = net.roads.findIndex(r => r.through);
  const toe = sw => Math.min(...sw.legs.straight[0].u);
  /** How far from the root roads a and b part: the toe of the points where they do. */
  net.div = (a, b) => {
    const A = net.roads[a].set, B = net.roads[b].set;
    for (let i = 0; i < Math.min(A.length, B.length); i++) if (A[i][1] !== B[i][1]) return toe(A[i][0]);
    throw new Error('shunt: the two roads are one');
  };
  net.clear = root.len + 1;                      // nothing stands nearer the root than this: it would foul the line
  net.setRoad = r => { for (const [sw, leg] of net.roads[r].set) sw.mode = sw.state = leg; };
  /** Where on road r a point u metres from the root is: { seg, d, dir } facing further in. */
  net.spot = (r, u) => {
    const seg = net.roads[r].segs.find(x => Math.min(...x.u) <= u && u <= Math.max(...x.u)) || net.roads[r].segs.at(-1);
    const dir = seg.u[1] > seg.u[0] ? 1 : -1;
    return { seg, d: THREE.MathUtils.clamp(dir > 0 ? u - seg.u[0] : seg.u[0] - u, 0, seg.len), dir };
  };
  return net;
}

export function buildShunt(net) {
  const group = new THREE.Group();
  const S = net.sidings, R = net.reception;
  // The pilot waits on the lead to the sidings, short of the first of their points; the neck
  // is the track before the reception road leaves, where it draws back with a goods train's wagons.
  const lead = S.length > 1 ? net.div(S[0], S[1]) : net.roads[S[0]].end - 60;
  const neck = R >= 0 ? net.div(R, S[0]) : 0;

  const uAt = (t, s) => {                          // a place on a train's route (`s`, in its own metres), as distance from the root
    const e = t.path[t._at(s)], d = THREE.MathUtils.clamp(s - e.s0, 0, e.seg.len), along = e.dir > 0 ? d : e.seg.len - d;
    return e.seg.u[0] + (e.seg.u[1] - e.seg.u[0]) * along / e.seg.len;
  };
  const front = t => uAt(t, t.s);
  const rear = t => front(t) - t.length;
  const inYard = t => { const a = t.path[t._at(t.s)].seg, b = t.path[t._at(t.s - t.length)].seg; return !!(a.yard || b.yard); };
  const stand = (vehicles, r, u, extra) => {       // put vehicles on road r with their front at u
    const t = new Train(net.track, vehicles, []);
    Object.assign(t, { auto: false, accidents: false, unsignalled: true, service: 'wagons', ...extra });
    net.setRoad(r);
    t.place(net.spot(r, u));        // (throws if a vehicle has no rails there)
    stock.add(t);
    t.update(0);
    group.add(t.group);
    return t;
  };
  let engine = null;
  const cuts = [];
  const stock = new Set();                         // everything of the yard's own on its rails: pilot and wagons
  const tow = new Map();                           // a driven train -> the cuts coupled to it
  /** Stand a cut of wagons on the next siding that is free (one is always left empty). */
  function addCut(vehicles) {
    const r = S.find(i => !net.roads[i].cut);
    if (r === undefined || cuts.length >= S.length - 1) return false;
    const road = net.roads[r], t = stand(vehicles, r, road.end - 4 - 6 * cuts.length, { name: 'wagons', status: 'standing' });
    if (t.length > CUT_MAX) { t.group.removeFromParent(); return false; }
    road.cut = t; t.road = r;
    cuts.push(t);
    return true;
  }
  /** The pilot, waiting on the lead. False if it and a cut would not fit there. */
  function addEngine(vehicle, smoke = null) {
    const room = lead - (R >= 0 ? neck + 16 : 0);
    if (engine || vehicle.userData.length + CUT_MAX + 4 > room) return false;
    engine = stand([vehicle], S[0], lead - 3, { smoke, name: 'Yard pilot', duty: 'shunting', status: 'waiting on the lead' });
    return true;
  }

  // Run these trains together until `left` metres (forwards positive) are made up; true once there.
  const run = (movers, left, dt, pace = PACE) => {
    const head = movers[0], want = Math.sign(left) * Math.min(pace, Math.sqrt(2 * 0.3 * Math.abs(left)) + 0.05);
    const v = Math.abs(left) < 0.05 ? 0 : THREE.MathUtils.clamp(want, head.speed - 0.6 * dt, head.speed + 0.35 * dt);
    // The regulator is shut while the train is moved (so every vehicle moves alike) and shown open after.
    for (const t of movers) { const say = t.status; t.dir = v < 0 ? -1 : 1; t.speed = v; t.throttle = 0; t.brake = v === 0 ? 1 : 0; t.update(dt); t.speed = v; t.status = say; }
    engine.throttle = v === 0 ? 0 : 0.35;
    return Math.abs(left) < 0.05;
  };
  // A job is a list of steps, each a function of the time step that answers true once done.
  const say = text => () => { engine.status = text; return true; };
  const light = to => dt => run([engine], to() - front(engine), dt, LIGHT);          // the engine by itself, its front to `to`
  const move = (cut, to) => dt => run([engine, cut], to() - front(cut), dt);         // engine and cut, the cut's front to `to`
  const route = (r, ...also) => () => { net.setRoad(r); engine.reroute(); for (const t of also) t.reroute(); return true; };
  const onto = cut => light(() => rear(cut) - MEET.gap);                              // buffer up behind a cut
  const freeSidings = () => S.filter(i => !net.roads[i].cut);
  const handy = () => cuts.filter(c => c.length <= CUT_MAX);       // the cuts the pilot can handle: a longer one, brought in by a train, stands till a train fetches it
  const park = (cut, r) => () => { net.roads[r].cut = cut; cut.road = r; cut.status = 'standing'; if (!cuts.includes(cut)) cuts.push(cut); return true; };
  const take = cut => () => { net.roads[cut.road].cut = null; cut.road = null; return true; };
  const spotIn = r => net.roads[r].end - 3 - Math.random() * 12;

  let job = null, wait = 8, clock = 0;
  let booked = null, bookedAt = 0, pending = null;     // the goods train expected, and the one standing ready
  /** Sort: a cut from one siding to another. */
  function sort() {
    const some = handy(), cut = some[Math.floor(Math.random() * some.length)], free = freeSidings();
    if (!cut || !free.length) return null;
    const from = cut.road, to = free[Math.floor(Math.random() * free.length)], aim = spotIn(to);
    return { cut, from, to, at: front(cut), steps: [
      light(() => Math.min(front(engine), lead - 3)),      // back to the lead first, if it has been standing clear in a siding
      route(from), say(`fetching wagons from road ${S.indexOf(from) + 1}`), onto(cut),
      say('drawing back along the lead'), move(cut, () => net.div(from, to) - 2), take(cut),
      route(to, cut), say(`propelling wagons into road ${S.indexOf(to) + 1}`), move(cut, () => aim), park(cut, to),
      say('running back to the lead'), light(() => lead - 3), say('waiting on the lead'),
    ] };
  }
  /** Exchange: wagons off the tail of the goods train on the reception road into a siding, and a cut from another siding on to it. */
  function exchange(train) {
    // As many of its last wagons as make a cut the pilot can handle, three at most, and never its last one.
    let n = 0, len = -MEET.gap;
    while (n < 3 && n < train.vehicles.length - 2 && len + MEET.gap + train.vehicles.at(-1 - n).userData.length <= CUT_MAX) len += MEET.gap + train.vehicles.at(-1 - n++).userData.length;
    const free = freeSidings(), some = handy(), pick = some[Math.floor(Math.random() * some.length)];
    if (!n || !free.length || !pick) return null;
    const to = free[0], from = pick.road, aim = spotIn(to), name = train.served?.name || 'the yard';
    let drop = null;
    return { cut: pick, from, to, train, steps: [
      () => { drop = train.split(n); Object.assign(drop, { name: 'wagons', status: 'standing' }); stock.add(drop); group.add(drop.group); drop.update(0); train.update(0); return true; },
      say('running round to the goods train'), light(() => neck - 2), route(R),
      dt => onto(drop)(dt),
      say('drawing wagons off the goods train'), dt => move(drop, () => neck - 2)(dt),
      () => route(to, drop)(), say(`propelling them into road ${S.indexOf(to) + 1}`), dt => move(drop, () => aim)(dt), () => park(drop, to)(),
      say(`fetching wagons for the goods train from road ${S.indexOf(from) + 1}`), light(() => net.div(to, from) - 2), route(from), onto(pick),
      say('drawing them back into the neck'), move(pick, () => neck - 2), take(pick),
      route(R, pick), say('propelling them on to the goods train'), move(pick, () => rear(train) - MEET.gap),
      () => {                                      // coupled up: the train is whole again and may go
        cuts.splice(cuts.indexOf(pick), 1);
        stock.delete(pick);
        train.join(pick);
        release(train);
        return true;
      },
      say('running back to the lead'), light(() => neck - 2), route(S[0]), light(() => lead - 3), say('waiting on the lead'),
    ] };
  }
  function release(train) {
    train.held = null;
    if (train.service === 'trip') train.service = train.usual || 'freight';
    if (pending === train) pending = null;
    train.reroute();
  }
  // --- trains under the player's hand ---
  const endsOf = t => [t.s, t.s - t.length].map(s => { const f = t.frameAt(s, {}); return { pos: f.pos, tan: f.tan }; });
  const beyond = r => { const [sw, leg] = net.roads[r].set.at(-1); return Math.max(...sw.legs[leg].at(-1).u); };   // where road r is clear of its points
  const NOT_HERE = 'wagons can only be set down in an empty siding, clear of its points', PILOT_THERE = 'the pilot is standing in that siding', PILOT_BOUND = 'the pilot is bringing wagons into that siding';
  const pilotIn = r => !!engine && net.roads[r].segs.includes(engine.path[engine._at(engine.s)].seg) && front(engine) > beyond(r);
  // The siding the pilot's job in hand has chosen for its wagons looks empty till they are in it. If it is a sort whose
  // cut still stands where it stood, the job can be called off and the siding given up; if not, the siding is taken.
  const boundFor = r => !!job && job.to === r;
  const unmoved = () => !job.train && job.cut.road === job.from && Math.abs(front(job.cut) - job.at) < 0.01;
  const callOffSort = () => {
    job = front(engine) <= lead - 2.9 ? null : { i: 0, steps: [say('running back to the lead'), light(() => lead - 3), say('waiting on the lead')] };     // (not left standing on the points: with every siding full there is no next job to move it)
    wait = 20;
  };
  let guest = false;                               // a driven train is in the yard, or has wagons of ours
  let said = '';                                   // a line for the player: what just happened to their train here
  let drawUp = null;                               // { train, way, left }: a driven train being drawn up to wagons to couple (`couple`)
  /**
   * The wagons a driven train could couple to from where it stands: the nearest cut in line with
   * it within 30 m of either end, as { cut, gapM, way } (`way` 1 ahead of it, -1 behind), or null.
   */
  function near(P) {
    if (P.auto || P.derailed || !P.couples || !inYard(P) || Math.abs(P.speed) > MEET.bump) return null;
    const mine = tow.get(P) || [], ends = endsOf(P);
    // (On its own road only: the track the engine's route runs over, 40 m either way.)
    const road = new Set();
    for (const e of P.path) if (e.s0 + e.seg.len > P.s - P.length - 40 && e.s0 < P.s + 40) road.add(e.seg);
    const on = (o, s) => road.has(o.path[o._at(s)].seg);
    let best = null;
    ends.forEach((e, i) => {
      const way = i === 0 ? 1 : -1;
      for (const o of cuts) {
        if (mine.includes(o) || o.derailed || o.road === null) continue;
        if (!on(o, o.s) && !on(o, o.s - o.length)) continue;
        for (const q of endsOf(o)) {
          const dx = q.pos.x - e.pos.x, dz = q.pos.z - e.pos.z, d = Math.hypot(dx, dz);
          if (d > MEET.near || d < MEET.gap + 0.35 || (dx * e.tan.x + dz * e.tan.z) * way < d * 0.94) continue;      // not in line ahead of this end
          if (!best || d < best.gapM) best = { cut: o, gapM: d, way };
        }
      }
    });
    return best;
  }
  /** Draw a driven train up to the wagons nearest it and couple: it creeps there by itself. Gives '' or why not. */
  function couple(P) {
    const n = near(P);
    if (!n) return 'no wagons within 30 m in line with the engine';
    drawUp = { train: P, way: n.way, left: MEET.drawUpS };
    return '';
  }
  /** Call off a draw-up, if this train is being drawn up to wagons: its regulator is shut. */
  function callOff(P) { if (drawUp?.train === P) { drawUp = null; P.throttle = 0; } }
  /**
   * Call every frame after the trains have moved. `trains` are those on the line: the ones the
   * player is driving are watched for meeting yard stock (and any train standing in the yard),
   * and whatever is coupled to one is carried along with it.
   */
  function meet(dt, trains) {
    guest = false;
    for (const P of trains) {
      const mine = tow.get(P) || [];
      // What is in tow keeps to the train's own route: a cut that has laid its way down another
      // leg of some points (they were changed, or the train's route was) lays it again. (Three
      // cuts drawn back out of a siding once parted, the first 27 m off on the next road.)
      if (mine.length) {
        const route = new Set(P.path.map(e => e.seg));
        for (const c of mine) if (c.path.some(e => e.seg.sw && !route.has(e.seg) && Object.values(e.seg.sw.legs).some(leg => leg.some(s => route.has(s))))) c.reroute();
      }
      // (A cut coupled from the far end of its siding faces the other way from the train: `way`.)
      // It is carried exactly as far as the train itself went this frame. (Given the train's speed
      // and left to step itself, a cut lost or gained a hair every frame to its own drag and
      // gradient, and after a long run stood metres off the tender.)
      let went = P.derailed || P._towS === undefined ? 0 : P.s - P._towS;
      if (Math.abs(went) > Math.abs(P.speed) * dt * 3 + 2) went = P.derailed ? 0 : P.speed * dt;      // put somewhere else (a turntable, the crane): not a move
      P._towS = mine.length ? P.s : undefined;
      for (const c of mine) { const d = went * c.way; c.dir = d < 0 ? -1 : 1; c.speed = 0; c.throttle = 0; c.s += d; c.update(0); }
      if (mine.length || (inYard(P) && (!P.auto || P !== booked))) guest = true;   // (the goods train the yard expects is no guest)
      if (drawUp?.train === P) {                   // creeping up to couple: the yard works the regulator
        drawUp.left -= dt;
        if (P.auto || P.derailed || drawUp.left <= 0 || !inYard(P)) drawUp = null;
        else { P.dir = drawUp.way; P.brake = 0; P.throttle = Math.abs(P.speed) < MEET.drawUp ? 0.3 : 0; }
      }
      if (P.auto || P.derailed || !(inYard(P) || mine.some(inYard)) || Math.abs(P.speed) < 0.02) continue;
      const group = [P, ...mine], towed = [...tow.values()].flat();
      const rest = [...stock, ...trains.filter(o => inYard(o))].filter(o => !group.includes(o) && !towed.includes(o) && o.vehicles.length);
      const reach = MEET.gap + 0.3 + Math.abs(P.speed) * dt;
      let hit = null, apart = 0, way = 1;
      for (const g of group) for (const e of endsOf(g)) for (const o of rest) for (const q of endsOf(o)) {
        const dx = q.pos.x - e.pos.x, dz = q.pos.z - e.pos.z;
        if (!hit && Math.hypot(dx, dz) < reach && (dx * e.tan.x + dz * e.tan.z) * P.speed > 0) { hit = o; apart = Math.hypot(dx, dz); way = (g === P ? 1 : g.way) * (e.tan.x * q.tan.x + e.tan.z * q.tan.z < 0 ? -1 : 1); }   // close, and closing
      }
      if (!hit) continue;
      if (Math.abs(P.speed) > MEET.bump && P.accidents) {
        said = 'Too fast to couple: off the road';
        const out = Math.random() < 0.5 ? 1 : -1, v = P.speed;
        P.speed = v * 0.4; P.derail(out);
        // (The yard's own, its wagons and its pilot, have no accidents of their own and are forced off here; anything else that has none, the crane or an engine off an engine shed, stays on.)
        if (!hit.derailed) { hit.speed = v * 0.5; hit.derail(-out, false, stock.has(hit)); }
        for (const t of [P, hit]) if (t.derailed) t.derailed.selfRight = MEET.righted;
      } else {
        // Buffers meet: the train (and what it has in tow) closes up to a coupling's length.
        const close = THREE.MathUtils.clamp(apart - MEET.gap, -0.5, 0.5) * Math.sign(P.speed);
        for (const g of group) { g.s += close * (g === P ? 1 : g.way); g.speed = 0; g.update(0); }
        P.speed = 0; P.throttle = 0; P._towS = P.s;       // (the closing up is done: not to be carried over again next frame)
        if (drawUp?.train === P) drawUp = null;
        // The pilot gives way: wagons it meant to sort are the player's for the taking (not those it
        // is moving, nor those it is fetching for a goods train that stands waiting for them).
        if (job?.cut === hit && !job.train && hit.road !== null) { job = null; wait = 20; }
        const cut = cuts.includes(hit) && job?.cut !== hit && hit.road !== null && !hit.derailed && P.couples;
        if (cuts.includes(hit) && !cut) said = !P.couples ? `${P.name} does not couple` : job?.train ? 'These wagons are for the goods train: the pilot has them in hand' : 'The pilot has these wagons in hand';
        if (cut) {                                 // buffered up to a cut of wagons: it couples
          said = `Coupled: ${hit.vehicles.length} wagon${hit.vehicles.length === 1 ? '' : 's'}`;
          net.roads[hit.road].cut = null; hit.road = null;
          cuts.splice(cuts.indexOf(hit), 1);
          hit.status = `coupled to ${P.name}`; hit.way = way;
          tow.set(P, [...mine, hit]); P.tows = tow.get(P); hit.towedBy = P; hit.reroute(); P._towS = P.s;
        }
      }
    }
  }
  /** What a driven train has coupled to it: a list of cuts (empty if none). */
  const towed = train => tow.get(train) || [];
  /**
   * Set down the wagons coupled to a train, or with none in tow those it picked up on the line.
   * They may only be left in an empty siding, clear of its points: answers '' when done, or why not.
   */
  function setDown(train) {
    const mine = towed(train);
    if (!mine.length && !train.picked) return 'nothing is coupled';
    if (Math.abs(train.speed) > 0.3) return 'stop first';
    if (!mine.length) return takeBack(train);
    const into = mine.map(c => {
      const a = c.path[c._at(c.s)].seg, b = c.path[c._at(c.s - c.length)].seg;
      return S.find(r => !net.roads[r].cut && net.roads[r].segs.includes(a) && net.roads[r].segs.includes(b) && rear(c) >= beyond(r) && front(c) <= net.roads[r].end + 0.5);
    });
    if (into.includes(undefined) || new Set(into).size !== into.length) return NOT_HERE;
    if (into.some(pilotIn)) return PILOT_THERE;
    if (into.some(boundFor)) { if (!unmoved()) return PILOT_BOUND; callOffSort(); }
    mine.forEach((c, i) => { c.towedBy = null; park(c, into[i])(); });
    tow.delete(train); train.tows = [];
    return '';
  }
  /**
   * Wagons a train picked up on the line (`train.picked`, src/wagons.js), brought into an empty siding: the yard
   * takes them for its own, by the rule above. Refused, the train is as it was.
   */
  function takeBack(train) {
    const n = train.picked, back = train.split(n);
    const ends = [back.s, back.s - back.length].map(s => back.path[back._at(s)]);
    const r = S.find(i => !net.roads[i].cut && ends.every(e => net.roads[i].segs.includes(e.seg)));
    // (How far from the root each end is: a cut pushed in ahead of its engine faces the root, and its front is the nearer end.)
    const u = r === undefined ? [] : [uAt(back, back.s), uAt(back, back.s - back.length)];
    const why = r === undefined || Math.min(...u) < beyond(r) || Math.max(...u) > net.roads[r].end + 0.5 ? NOT_HERE : pilotIn(r) ? PILOT_THERE : boundFor(r) && !unmoved() ? PILOT_BOUND : '';
    if (why) { train.join(back); train.picked = n; return why; }
    if (boundFor(r)) callOffSort();
    let cut = back;
    if (u[0] < u[1]) {
      // The yard's stock all faces away from the root (`front` and `rear` take it so): the same wagons, where they stand, as a cut that does.
      const e = ends[1], d = THREE.MathUtils.clamp(back.s - back.length - e.s0, 0, e.seg.len);
      cut = new Train(net.track, back.vehicles.slice().reverse(), []);
      for (const v of cut.vehicles) v.userData.strips = null;
      cut.place({ seg: e.seg, d: e.dir > 0 ? d : e.seg.len - d, dir: -e.dir });
    }
    Object.assign(cut, { auto: false, accidents: false, unsignalled: true, service: 'wagons', name: 'wagons', status: 'standing' });
    stock.add(cut); group.add(cut.group); cut.update(0); train.update(0);
    park(cut, r)();
    return '';
  }
  /** Let go of what a train has in tow, where it stands: the cuts, the yard's no longer (src/wagons.js takes them). */
  function letGo(train) {
    const mine = towed(train);
    for (const c of mine) { c.towedBy = null; stock.delete(c); }
    tow.delete(train); train.tows = [];
    return mine;
  }
  /** Is any of the yard's stock (or anything in tow) standing on these points? */
  const occupies = sw => [...stock].some(t => t.vehicles.length && t.occupies(sw));
  /** After points have been changed by hand: what is in tow follows the new route. */
  const reroute = () => { for (const list of tow.values()) for (const c of list) c.reroute(); };

  /** A goods train asks to come for an exchange: true if the yard will take it (one at a time). */
  function book(train) {
    if (booked || !engine || R < 0 || !handy().length || guest || towed(train).length || train.picked || !train.couples) return false;
    booked = train; bookedAt = clock;
    return true;
  }
  /** The booked train has come to a stand on the reception road. */
  function receive(train) {
    if (train !== booked || !engine) return release(train);
    train.held = `exchanging wagons at ${train.served?.name || 'the yard'}`;
    pending = train;
  }

  function update(dt) {
    clock += dt;
    // The booking lapses once the train has gone on its way (or never came).
    if (booked && !pending && !booked.held && !inYard(booked) && (booked.service !== 'trip' || clock - bookedAt > Math.max(1500, (net.track.lapM || 0) / 5))) {
      if (booked.service === 'trip') release(booked);
      booked = null;
    }
    // A wreck in the yard lies until the gang has it back on; nothing else moves meanwhile.
    // Nor while a train under the player's hand is in the yard.
    const wrecks = [...stock].filter(t => t.derailed);
    for (const t of wrecks) t.update(dt);
    if (!engine) return;                           // (a yard nobody works: its wrecks are righted, and that is all)
    if (wrecks.length || job?.train?.derailed || (guest && !job?.clear)) {
      // With a driven train about and nothing in hand, the pilot gets off the lead: it runs up
      // to the wagons in one of the sidings and stands there, leaving the other roads open.
      // (Wagons near the points leave it no room behind them but on the points: others are looked for first.)
      const there = cuts.filter(c => c.road !== null && !c.derailed), away = there.find(c => rear(c) - MEET.gap - engine.length >= beyond(c.road)) || there[0];
      if (guest && !job && !wrecks.length && away && front(engine) <= lead - 2.9) {
        job = { clear: true, i: 0, steps: [route(away.road), say(`standing clear in road ${S.indexOf(away.road) + 1}`), onto(away)] };
      } else {
        if (!wrecks.includes(engine)) { engine.speed = 0; engine.throttle = 0; engine.update(dt); if (!job?.clear) engine.status = guest ? 'standing: a train is in the yard' : 'standing: wagons off the road'; }
        return;
      }
    }
    if (!job) {
      engine.speed = 0; engine.throttle = 0; engine.update(dt);
      if (pending) {
        job = exchange(pending);
        if (!job) release(pending);
      } else if ((wait -= dt) <= 0 && !(booked && inYard(booked))) job = sort();    // nothing new while a train is running in
      if (!job) return;
      job.i = 0;
    }
    while (job.steps[job.i](dt)) {
      dt = 0;                                      // the time has been used: later steps only begin
      if (++job.i >= job.steps.length) { if (job.clear && guest) job.i--; else { job = null; wait = 15 + Math.random() * 25; } break; }   // (standing clear lasts as long as the guest stays)
    }
  }
  return { group, net, cuts, stock, update, addCut, addEngine, book, receive, front, rear, meet, towed, setDown, letGo, occupies, reroute, near, couple, callOff,
    get said() { const s = said; said = ''; return s; },
    get engine() { return engine; }, get job() { return job; }, get booked() { return booked; }, get pending() { return pending; },
    hurry() { wait = 0; } };
}
