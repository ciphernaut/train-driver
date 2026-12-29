// The engine shed: a turntable where two roads off the running line meet, a fan of shed roads
// under a roundhouse, and spare engines. An engine comes on shed by one road and goes off by the
// other, so nothing reverses on the running line: now and then one is turned, sent out, runs
// a lap of the outer line as a light engine and comes back. Between times engines are moved
// from one shed road to another. The player may ask for an engine that is on shed (`call`): it is
// turned out next, and is theirs to drive once it is off the table.
//
// A layout asks for one with  yard: { arrive: 'label', depart: 'label', stalls, open, road,
// roofFrom, look, side, spares }: the two labels are TTE pieces (the ends of the roads on and off
// shed) and the rest sizes the shed (all may be left out: six roads under one roof; each key is
// described in src/layout.js). The table and the shed
// roads are not layout pieces: they are worked out (src/shed.js), in studs like the rest (a
// 96-stud table: 27.6 m, long enough for a Pacific and its tender; shed roads of 112 studs set
// 15 degrees apart). The roads on and off shed are ordinary signalled track.
//
// Where the two roads face each other across the pit (`at.through`) the table is a through road.
// With nothing in hand the shed keeps it lined up with them, and then it is part of the line: its
// track is joined to both roads and is a section of its own (`tableSection` in src/signals.js),
// which any train may be given and which holds the table (`held`) until the train, and any wagons
// it has in tow, is 3 m clear of the pit. A train on the road on shed, or given it, has the shed
// finish what it has begun and start nothing else. Whenever the table is not lined up its track is cut out of the
// line, the road on shed is `shut` and its disc is at danger; a train that passes the disc then
// (`Train.passDanger`) is off the rails into the pit, and the shed stands still until it is cleared.
// An engine of the shed's that comes home under its own driver is taken as at any shed, once its
// front is on the table; in the player's hand, or with wagons, it crosses like any train. Where the roads cross at the table (the first world) it has no block and no signal.
import * as THREE from 'three';
import { TABLE_R as R, FAN, shedDef, shedPlace, shedRoads, fillOrder, parkRho } from './shed.js';
import { segFrame, buildTrackMesh, TRACK_Y, RAIL_TOP } from './world.js';
import { tableSection } from './signals.js';
import { drawWorks } from './shed-look.js';
import { Train } from './train.js';

const TURN = 0.085;               // rad/s: about half a turn in 40 s
const CRAWL = 2.2;                // m/s on shed roads
const CLEAR = 3;                  // m: how far from the pit's edge a train that has crossed is clear of it
const EDGE = 1.5;                 // m: with its front this near an open pit a train is as good as in it
const SHUT = { name: 'the turntable' };   // what holds a train at the disc: see `shut` in train.js, `_signals`

const seg = (x, y, th, len) => ({ i: 0, x, y, th, len, k: 0, h0: 0, h1: 0, ends: [[], []], piece: 'yard', sw: null, leg: null, stops: [] });
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));   // `to`, by the shorter way round

/** Where a layout's yard stands: src/shed.js's `shedPlace`, with `pos` (world) for the middle of the turntable. */
export function yardPlace(track, def) {
  const at = shedPlace(track, def);
  return { pos: new THREE.Vector3(at.x, TRACK_Y, -at.y), ...at };
}

/**
 * hooks: { leave(train), arrive(train) } tell the game when an engine goes out on the line and when
 * it is back on the table; { trains(), tow(train) } tell a through shed which trains there are and
 * what wagons (trains of their own) each has in tow; `accidents: false`: nothing comes off the rails.
 */
export function buildYard(track, def, style = 'real', hooks = {}) {
  const at = yardPlace(track, def), group = new THREE.Group();
  const shed = shedDef(def), n = shed.stalls, order = fillOrder(n, shed.open);
  // The shed roads, fanned away from the line.
  const roads = shedRoads(shed, at.out).map(r => ({ ...r, seg: seg(at.x + R * Math.cos(r.angle), at.y + R * Math.sin(r.angle), r.angle, r.len), engine: null }));
  const table = { angle: at.arrive.th, seg: seg(0, 0, 0, 2 * R), group: new THREE.Group(), engine: null };
  const setTable = angle => {
    table.angle = angle;
    Object.assign(table.seg, { x: at.x - R * Math.cos(angle), y: at.y - R * Math.sin(angle), th: angle });
    table.group.rotation.y = angle;
  };
  table.group.position.set(at.pos.x, 0, at.pos.z);
  setTable(table.angle);

  // --- what it looks like ---
  const flat = (color, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: metal, side: THREE.DoubleSide });
  const brick = flat(0x8a4b3c), slate = flat(0x49525c), stone = flat(0xb9b2a3), iron = flat(0x2c3338, 0.4), dark = flat(0x2a2623), red = flat(0xa8322a);
  const box = (parent, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const world = (r, angle, y) => new THREE.Vector3(at.pos.x + r * Math.cos(angle), TRACK_Y + y, at.pos.z - r * Math.sin(angle));
  const fixed = new THREE.Group();
  group.add(fixed, table.group);
  if (shed.look === 'works') drawWorks({ at, def: shed, roads, table, fixed });      // src/shed-look.js
  else {
    // The pit: a dark floor with a stone kerb round it (drawn on the ground, not dug into it).
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.6, 48), dark);
    floor.rotation.x = -Math.PI / 2; floor.position.copy(world(0, 0, 0.05)); floor.receiveShadow = true;
    const kerb = new THREE.Mesh(new THREE.RingGeometry(R + 0.6, R + 1.3, 48), stone);
    kerb.rotation.x = -Math.PI / 2; kerb.position.copy(world(0, 0, 0.07)); kerb.receiveShadow = true;
    fixed.add(floor, kerb);
    // The table: a deck between two girders, a cabin for the man who turns it, a pivot.
    for (const z of [-2.05, 2.05]) box(table.group, red, 2 * R, 1.5, 0.28, 0, TRACK_Y + 0.55, z);
    box(table.group, iron, 2 * R, 0.16, 3.9, 0, TRACK_Y + 0.1, 0);
    box(table.group, iron, 1.6, 2.3, 1.3, R - 2.4, TRACK_Y + 1.5, 2.95);
    box(table.group, slate, 1.9, 0.14, 1.6, R - 2.4, TRACK_Y + 2.7, 2.95);
    const pivot = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 0.5, 16), iron);
    pivot.position.set(0, TRACK_Y - 0.1, 0); table.group.add(pivot);
    // The roundhouse over the far end of the roofed shed roads: back and end walls, a pitched roof with
    // a smoke vent over each road, and a pillar between each pair of doorways.
    const roofed = roads.filter(r => r.roofed), bays = roofed.length;
    const a0 = roofed[0].angle - FAN / 2, r0 = R + shed.roofFrom, r1 = R + roofed[0].len + 2.5;
    const tris = { brick: [], slate: [] };
    const quad = (list, a, b, c, d) => list.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
    const EAVE = 6.4, RIDGE = 8.2, rm = (r0 + r1) / 2;
    for (let i = 0; i < bays; i++) {
      const a = a0 + i * FAN, b = a + FAN;
      quad(tris.slate, world(r0, a, EAVE + 0.5), world(r0, b, EAVE + 0.5), world(rm, b, RIDGE), world(rm, a, RIDGE));
      quad(tris.slate, world(rm, a, RIDGE), world(rm, b, RIDGE), world(r1, b, EAVE), world(r1, a, EAVE));
      quad(tris.brick, world(r1, a, -0.3), world(r1, b, -0.3), world(r1, b, EAVE), world(r1, a, EAVE));           // back wall
      quad(tris.brick, world(r0, a, 5.5), world(r0, b, 5.5), world(r0, b, EAVE + 0.5), world(r0, a, EAVE + 0.5)); // over the doorway
      const vent = box(fixed, iron, 1.1, 1.3, 2.4, 0, 0, 0);
      vent.position.copy(world(rm - 4, a + FAN / 2, RIDGE + 0.2)); vent.rotation.y = a + FAN / 2;
    }
    for (let i = 0; i <= bays; i++) {
      const a = a0 + i * FAN, p = box(fixed, brick, 0.8, 6.4, 0.8, 0, 0, 0);
      p.position.copy(world(r0, a, 2.9)); p.rotation.y = a;
      if (i > 0 && i < bays) continue;
      quad(tris.brick, world(r0, a, -0.3), world(r1, a, -0.3), world(r1, a, EAVE), world(r0, a, EAVE + 0.5));     // end wall
      tris.brick.push(...[world(r0, a, EAVE + 0.5), world(r1, a, EAVE), world(rm, a, RIDGE)].flatMap(v => [v.x, v.y, v.z]));   // its gable
    }
    for (const [name, mat] of [['brick', brick], ['slate', slate]]) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(tris[name], 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; fixed.add(m);
    }
  }
  // The rails: the roads once, and the table's own length of track, which turns with it.
  let rails = [];
  const lay = look => {
    for (const m of rails) m.parent.remove(m);
    const still = buildTrackMesh({ segments: roads.map(r => r.seg), switches: [] }, look);
    const turning = buildTrackMesh({ segments: [seg(-R, 0, 0, 2 * R)], switches: [] }, look);
    group.add(still); table.group.add(turning);
    rails = [still, turning];
  };
  lay(style);

  // --- the engines ---
  // An engine is on a road or on the table. `rho` is where its middle is along that road's line,
  // measured from the middle of the turntable; `nose` is +1 facing away from the table.
  const engines = [];
  const lineUp = (eng, r, alone) => {
    const t = eng.train, same = Math.cos(table.angle - r.angle) > 0 ? 1 : -1, half = eng.len / 2;
    if (alone) { t.path = [{ seg: r.seg, dir: eng.nose, s0: 0 }]; t.s = (eng.nose > 0 ? eng.rho - R : R + r.len - eng.rho) + half; }
    else if (eng.nose > 0) { t.path = [{ seg: table.seg, dir: same, s0: 0 }, { seg: r.seg, dir: 1, s0: 2 * R }]; t.s = eng.rho + R + half; }
    else { t.path = [{ seg: r.seg, dir: -1, s0: 0 }, { seg: table.seg, dir: -same, s0: r.len }]; t.s = R + r.len - eng.rho + half; }
  };
  const parkAt = (eng, r) => parkRho(eng.len, r, shed);
  /** Stand an engine (a loaded vehicle) on the first free shed road: its Train, or null if it is too long for the table. Throws if it has no rails there. */
  function addEngine(vehicle, smoke = null) {
    const len = vehicle.userData.length, free = order.map(i => roads[i]).find(r => !r.engine);
    if (len > 2 * R - 1 || !free) return null;
    const train = new Train(track, [vehicle], []);
    Object.assign(train, { auto: false, accidents: false, smoke, service: 'light', duty: 'light engine', status: 'on shed' });
    const eng = { train, len, road: free, rho: 0, nose: engines.length % 2 ? 1 : -1, e: 1 };
    eng.rho = parkAt(eng, free);
    lineUp(eng, free, true);
    train.setOn('the engine shed');
    free.engine = eng;
    train.update(0);
    train.status = 'on shed';
    group.add(train.group);
    engines.push(eng);
    return train;
  }

  // What is going on in the shed: nothing (waiting), or a job done in steps.
  //   move:   an engine goes from one shed road to another          fetch, out, turn, in
  //   leave:  an engine is turned to face the road off shed and given to the auto-driver
  //                                                                  fetch, out, turn, go
  //   settle: an engine that has run on to the table from the line goes to a shed road   centre, turn, in
  // `out` are the engines out on the line (the shed sends one at a time by itself; the player may
  // ask for more), and `away` the one of them the table is being kept for: the first whose route
  // has reached the road on shed, else the first out. Each is the game's to move until it is
  // back on the table.
  // `wanted` is an engine the player has asked for: it is the next to be turned out.
  let job = null, wait = 6, trip = 40, away = null, joined = false, wanted = null, trips = 0;
  const out = [];
  const routedIn = t => t.path.some(e => e.seg === at.arrive.seg);      // the road on shed is on this train's route
  // What the engine asked for is waiting on, for its status line: the player sees their turn.
  const homecoming = () => (away && (at.through ? own(away.train) && onRoad() === away.train : routedIn(away.train)) ? away : null);
  const turn = () => (at.through && inPit ? `waiting for the turntable: ${inPit.name} lies in the pit`
    : held ? 'waiting for the turntable: a train is crossing'
    : at.through && !job && !homecoming() && onRoad() ? `next off shed, once ${onRoad().name} has crossed the turntable`
    : job && job.eng !== wanted ? `next off shed, once ${job.eng.train.name} is clear of the turntable`
    : !job && homecoming() ? `next off shed, once ${homecoming().train.name} has come on to the turntable` : 'next off shed');
  /** The player asks for an engine that is on shed. Gives a line to show: why not, or what happens next. */
  function call(train) {
    const eng = engines.find(e => e.train === train);
    if (!eng) return null;
    wanted = eng;
    // The shed drops what it was about to do for another engine, unless that engine has begun to
    // move: then the move is finished, to clear the table (the user, 2026-12-26).
    if (job && job.eng !== eng && job.step === 'fetch') { say(job.eng, 'on shed'); job = null; }
    return `${train.name}: ${turn()}. Yours to drive once it is off the turntable`;
  }
  const say = (eng, text) => { eng.train.status = text; };
  const drive = (eng, to, dt, grip = 0.5) => {   // run the engine along its line to rho = to; true once there
    const t = eng.train, gap = (to - eng.rho) * eng.nose;          // how far to go, forwards positive
    const want = Math.sign(gap) * Math.min(CRAWL, Math.sqrt(2 * 0.25 * Math.abs(gap)) + 0.05);
    const v = Math.abs(gap) < 0.04 ? 0 : THREE.MathUtils.clamp(want, t.speed - grip * dt, t.speed + 0.3 * dt);
    const text = t.status, before = t.s;
    t.auto = false; t.dir = v < 0 ? -1 : 1; t.speed = v; t.throttle = 0; t.brake = v === 0 ? 1 : 0;
    t.update(dt);
    t.speed = v; t.throttle = v === 0 ? 0 : 0.3; t.status = text;
    eng.rho += (t.s - before) * eng.nose;
    return v === 0;
  };
  const rest = (eng, dt) => { const text = eng.train.status; eng.train.speed = 0; eng.train.update(dt); eng.train.status = text; };
  const swing = (to, dt) => {                    // turn the table towards `to`; true once there
    const left = turnTo(table.angle, to) - table.angle, step = Math.sign(left) * Math.min(Math.abs(left), TURN * dt);
    setTable(table.angle + step);
    return Math.abs(left - step) < 1e-4;
  };
  const nearer = angle => (Math.cos(table.angle - angle) > 0 ? angle : angle + Math.PI);   // that line, by the shorter turn
  const same = angle => (Math.cos(table.angle - angle) > 0 ? 1 : -1);
  const pick = list => list[Math.floor(Math.random() * list.length)];

  // --- the through road ---
  // `section`: the table as a block. `lined`: it is lined up with the through road, nothing of
  // the shed's is on it, and its track is joined to both roads. `held`: the train it is held for.
  // `inPit`: a wreck lying in it, or so near that the table could not turn.
  let section = null, lined = false, held = null, inPit = null;
  const trains = () => hooks.trains?.() || [], tow = t => hooks.tow?.(t) || [];
  /** Has it wagons: the shunting yard's in tow, or some coupled behind it on the line (src/wagons.js)? */
  const laden = t => tow(t).length > 0 || t.picked > 0;
  // An engine off shed that its own driver brings home is the shed's to take. In the player's hand,
  // or with wagons, it is a train like any other.
  const own = t => t.auto && out.some(e => e.train === t) && !laden(t);
  /** The train that is on the road on shed, or has been given it, with the pit still ahead of it. */
  const onRoad = () => {
    const t = at.arrive.seg.block?.owner;
    return t && t.path.some(e => e.seg === at.arrive.seg && e.dir > 0 && e.s0 + e.seg.len > t.s) ? t : null;
  };
  const frontOver = t => t.path.some(e => e.seg === table.seg && t.s >= e.s0 + e.seg.len);      // its front has left the table by the far edge
  const over = t => [t, ...tow(t)].some(x => x.path.some(e => e.seg === table.seg && x.s > e.s0 - CLEAR && x.s - x.length < e.s0 + e.seg.len + CLEAR));
  const nearPit = t => t.vehicles.some(v => [-0.5, 0, 0.5].some(k => {
    const p = new THREE.Vector3(k * v.userData.length, 0, 0).applyQuaternion(v.quaternion).add(v.position);
    return Math.hypot(p.x - at.pos.x, p.z - at.pos.z) < R + CLEAR;
  }));
  /** The table is lined up and clear: its track becomes part of the line. */
  function join() {
    if (lined || !section) return;
    const s = table.seg, a = same(at.arrive.th) > 0 ? 0 : 1;      // which end of the table's track meets the road on shed
    s.block = section; s.fwd = a ? -1 : 1;
    s.ends[a] = [{ seg: at.arrive.seg, end: 1 }]; s.ends[1 - a] = [{ seg: at.depart.seg, end: 1 }];
    at.arrive.seg.ends[1] = [{ seg: s, end: a }]; at.depart.seg.ends[1] = [{ seg: s, end: 1 - a }];
    at.arrive.seg.shut = null;
    lined = true;
  }
  /** The shed takes the table back: its track leaves the line, and every route that ran over it (but `keep`'s, which stands on it) ends at the pit. */
  function part(keep = null) {
    const s = table.seg;
    lined = false;
    s.block = null; s.ends = [[], []];
    at.arrive.seg.ends[1] = []; at.depart.seg.ends[1] = [];
    at.arrive.seg.shut = SHUT;
    for (const t of trains().flatMap(t => [t, ...tow(t)])) {
      if (t === keep) continue;
      const ahead = t.path.findIndex(e => e.seg === s && e.s0 > t.s - 0.01);
      if (ahead > 0) t.path.length = ahead;
      const behind = t.path.findLastIndex(e => e.seg === s && e.s0 + e.seg.len < t.s - t.length + 0.01);
      if (behind >= 0) t.path.splice(0, behind + 1);
    }
  }
  /** After the track has been divided into blocks: a through shed's table is one too, and is lined up to begin with. */
  function signal() {
    if (!at.through || section) return;
    table.seg.limit = at.arrive.seg.limit;
    section = tableSection(track, at.arrive.seg, table.seg);
    at.arrive.seg.shut = SHUT;
    for (const sw of track.switches) if (sw.toShed) sw.through = true;
    join();
  }
  /** An engine of the shed's has its front on the table (`on`, of its route): taken from its driver, to be stopped in the middle. */
  function take(eng, on) {
    const t = eng.train;
    hooks.arrive?.(t);
    Object.assign(t, { auto: false, toShed: false, outer: false, overdrive: false });
    eng.nose = 1; eng.rho = t.s - on.s0 - R - eng.len / 2;      // along the table, the way it is going
    eng.e = on.dir;
    engines.push(eng);
    out.splice(out.indexOf(eng), 1);
    away = null; joined = false;
    job = { kind: 'settle', eng, to: pick(roads.filter(r => !r.engine)), step: 'centre' };
    say(eng, 'running on to the turntable');
  }
  /** Past the disc at danger, and the table is not there: the train is off the rails into the pit, on the side with no shed roads. */
  function fallIn(all) {
    for (const t of all) {
      const e = t.path.at(-1);
      // (An engine off shed has `accidents` off, for the shed's sake: here it falls in like any other.)
      if (t.derailed || !(t.accidents || (hooks.accidents !== false && out.some(o => o.train === t)))) continue;
      if (e.seg !== at.arrive.seg || e.dir < 0 || t.speed <= 0 || t.s < e.s0 + e.seg.len - EDGE) continue;
      const had = t.accidents;
      t.accidents = true;                        // for this call alone: nothing else can put a shed engine off the rails
      t.derail(Math.sin(at.out - at.arrive.th) > 0 ? 1 : -1, true);      // an accident, a wreck, and not a train merely off the rails
      t.accidents = had;
      Object.assign(t.derailed, { into: `${SHUT.name} pit`, drag: 3 });      // (it runs on over the edge a few metres)
      t.danger = false; t.dangerIn.clear();
    }
  }
  /** Who the table is held for. An engine given back to the shed before its front is off the table is let go of, to be taken. */
  function hold() {
    if (held && ((own(held) && !frontOver(held)) || (section.owner !== held && !over(held)))) held = null;
    if (!held && section.owner && !own(section.owner)) held = section.owner;
  }
  /** An engine coming home whose front is on the table is the shed's. */
  function takeHome() {
    for (const eng of out) {
      const t = eng.train, on = t.path.find(e => e.seg === table.seg && t.s > e.s0 + 1 && t.s < e.s0 + e.seg.len);
      if (!on || t.derailed || !own(t)) continue;
      t.path.length = t.path.indexOf(on) + 1;
      for (const b of t.claims) { b.owner = null; t.owned.delete(b); }      // the road off shed, set for it with the table
      t.claims.clear();
      part(t);
      table.engine = eng;
      take(eng, on);
      return;
    }
  }
  /**
   * The breakdown crane is let into the sections a train in trouble holds, and so may stand in one
   * with a train that is back on the rails and waits here for the table, with no signal between
   * them: it is told to keep clear of that train's tail (`follows` in src/train.js).
   */
  function spaceOut(all) {
    const blocks = t => { const b = new Set(); for (let i = t._at(t.s - t.length); i < t.path.length && t.path[i].s0 <= t.s; i++) if (t.path[i].seg.block) b.add(t.path[i].seg.block); return b; };
    const here = all.find(t => { const b = blocks(t); return !t.home && (b.has(at.arrive.seg.block) || b.has(section)); }), its = here && blocks(here);
    for (const t of all) if (t.home) t.follows = here && [...blocks(t)].some(b => its.has(b)) ? here : null;
  }
  /** What a through shed does each frame before its own work. Says whether it may go on with its job, or begin one. */
  function workThrough(dt) {
    const all = trains();
    hold();
    spaceOut(all);
    if (!lined) fallIn(all);
    inPit = all.find(t => t.derailed && nearPit(t)) || null;
    if (inPit) {                                 // nothing moves until it is cleared (an engine going off shed has its own driver)
      if (job && job.step !== 'go') rest(job.eng, dt);
      return false;
    }
    away = out.find(e => own(e.train) && e.train === onRoad()) || out[0] || null;
    if (lined) takeHome();
    if (!job && !lined && swing(nearer(at.arrive.th), dt)) join();
    return !!job || !(held || section.owner || onRoad() || all.some(over));
  }

  function update(dt) {
    for (const eng of engines) if (eng !== job?.eng) rest(eng, dt);
    if (wanted && wanted !== job?.eng && engines.includes(wanted)) say(wanted, turn());
    // An engine off shed that has wagons is not driven home by itself: it would only run through, or stand across a table that is no way through.
    for (const { train: t } of out) if (t.toShed !== !laden(t)) { t.toShed = !t.toShed; t.reroute(); }
    if (at.through) { if (!workThrough(dt)) return; }
    else {
      // The engine out on the line. Once the road on shed is the end of its route, the table is
      // set for it and made part of that route, so it runs straight on.
      // (One with wagons is not the shed's to take, whoever drives it.)
      if (!joined) { const alone = out.filter(e => !laden(e.train)); away = alone.find(e => routedIn(e.train)) || alone[0] || null; }
      if (away) {
        const t = away.train, last = t.path.at(-1);
        if (!joined && !job && t.path.some(e => e.seg === at.arrive.seg) && swing(nearer(at.arrive.th), dt) && last.seg === at.arrive.seg) {
          t.path.push({ seg: table.seg, dir: same(at.arrive.th), s0: last.s0 + last.seg.len });
          joined = true; table.engine = away;
        }
        let on = joined && t.path.at(-1);
        if (on && on.seg !== table.seg) { on = null; joined = false; table.engine = null; }   // its route was made afresh: join it again
        if (on && t.s > on.s0 + 1 && !t.derailed) {
          // Its front is on the table: the shed takes it from the driver and stops it in the middle.
          take(away, on);
        }
      }
    }
    if (!job) {
      trip -= dt;
      if (wanted) wait = 0;
      if ((wait -= dt) > 0 || !engines.length) return;
      if (homecoming()) return;      // keep the table for the engine coming on shed
      const asked = engines.includes(wanted) ? wanted : null, eng = asked || pick(engines);
      if (asked) wanted = null;
      if (asked || (!out.length && trip <= 0)) job = { kind: 'leave', eng, from: eng.road, step: 'fetch' };
      else {
        const free = roads.filter(r => !r.engine);
        if (!free.length) return;
        job = { kind: 'move', eng, from: eng.road, to: pick(free), step: 'fetch', flip: Math.random() < 0.6 };
      }
      if (lined) part();                         // the table is the shed's again
      job.aim = nearer(eng.road.angle);
      say(eng, 'waiting for the turntable');
    }
    const { eng } = job;
    if (job.step === 'centre') {
      // Once its tail is on the table too it is done with the road on shed: that is cut from its
      // route, or an engine past the middle would ask for the road to back up, and be refused for
      // good by a train that has it and waits for the table.
      const t = eng.train, on = t.path.at(-1);
      if (t.path.length > 1 && t.s - t.length >= on.s0 + 0.5) t.path = [on];      // (0.5: how near the end of its route a train may stand, `Train.update`)
      if (drive(eng, 0, dt, 1.4)) {
        eng.train.path = [{ seg: table.seg, dir: eng.e, s0: 0 }];      // it is wholly on the table: let go of the line
        eng.train.s = R + eng.len / 2;
        job.aim = Math.random() < 0.5 ? nearer(job.to.angle) : nearer(job.to.angle) + Math.PI;
        job.step = 'turn'; say(eng, 'on the turntable');
      }
    } else if (job.step === 'fetch') {
      rest(eng, dt);
      if (swing(job.aim, dt)) { lineUp(eng, job.from, false); job.step = 'out'; say(eng, 'running on to the turntable'); }
    } else if (job.step === 'out') {
      if (drive(eng, 0, dt)) {
        // On the table: remember which way it faces along the table, then turn for where it is going.
        eng.e = eng.nose * same(job.from.angle);
        job.from.engine = null; eng.road = null; table.engine = eng;
        if (job.kind === 'leave') job.aim = eng.e > 0 ? at.depart.th + Math.PI : at.depart.th;       // nose to the road off shed
        else job.aim = job.flip ? nearer(job.to.angle) + Math.PI : nearer(job.to.angle);
        job.step = 'turn'; say(eng, 'on the turntable');
      }
    } else if (job.step === 'turn') {
      rest(eng, dt);
      if (!swing(job.aim, dt)) return;
      if (job.kind === 'leave') {
        // Off shed: the table and the road beyond are its route, and the auto-driver has it.
        const t = eng.train;
        t.path = [{ seg: table.seg, dir: eng.e, s0: 0 }, { seg: at.depart.seg, dir: -1, s0: 2 * R }];
        t.s = R + eng.len / 2;
        Object.assign(t, { auto: true, toShed: true, outer: track.layout?.lines !== 'each-way', dir: 1, brake: 0, throttle: 0, dwell: 0 });
        // (Where a layout sends light engines one way or another by turns, `high` with `every`,
        // the turn goes by trips off shed: a light engine makes no calls to count.)
        t.callsMade = trips++;
        engines.splice(engines.indexOf(eng), 1);
        out.push(eng); job.step = 'go'; say(eng, 'coming off shed');
        hooks.leave?.(t);
      } else {
        eng.nose = eng.e * same(job.to.angle);
        eng.rho = 0;
        lineUp(eng, job.to, false);
        table.engine = null; eng.road = job.to; job.to.engine = eng;
        job.step = 'in'; say(eng, 'going on shed');
      }
    } else if (job.step === 'go') {
      // The table stays put until the engine's tail is off it. (The table is not joined to the road
      // off shed, so a reroute with the engine wholly on it drops the road: it is given back.)
      const last = eng.train.path.at(-1);
      if (last.seg === table.seg) eng.train.path.push({ seg: at.depart.seg, dir: -1, s0: last.s0 + last.seg.len });
      if (eng.train.s - eng.len > 2 * R + 1) { table.engine = null; job = null; wait = 20 + Math.random() * 30; trip = 90 + Math.random() * 60; }
    } else if (drive(eng, parkAt(eng, job.to), dt)) {
      lineUp(eng, job.to, true);
      say(eng, 'on shed');
      job = null; wait = 25 + Math.random() * 35;
    }
  }

  return { group, engines, roads, table, at, addEngine, update, call, signal, through: at.through, get lined() { return lined; }, get held() { return held; }, holds: train => engines.some(e => e.train === train), setStyle: lay, get job() { return job; }, get away() { return (away || out[0])?.train || null; }, get out() { return out.map(e => e.train); }, hurry() { wait = 0; trip = Math.min(trip, 0); } };
}
