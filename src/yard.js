// The engine shed: a turntable where two roads off the running line meet, a fan of shed roads
// under a roundhouse, and spare engines. An engine comes on shed by one road and goes off by the
// other, so nothing reverses on the running line: now and then one is turned, sent out, runs
// a lap of the outer line as a light engine and comes back. Between times engines are moved
// from one shed road to another. The player may ask for an engine that is on shed (`call`): it is
// turned out next, and is theirs to drive once it is off the table.
//
// A layout asks for one with  yard: { arrive: 'label', depart: 'label', stalls, spares }: the two
// labels are TTE pieces (the ends of the roads on and off shed) and the turntable stands where
// their lines cross. The table and the shed roads are not layout pieces: they are worked out
// here, in studs like the rest (a 96-stud table: 27.6 m, long enough for a Pacific and its
// tender; shed roads of 112 studs set 15 degrees apart). The table has no blocks or signals;
// the roads on and off shed are ordinary signalled track.
import * as THREE from 'three';
import { STUD_M, pose } from './layout.js';
import { segFrame, buildTrackMesh, TRACK_Y, RAIL_TOP } from './world.js';
import { Train } from './train.js';

const R = 48 * STUD_M;            // half the turntable
const STALL = 112 * STUD_M;
const FAN = THREE.MathUtils.degToRad(15);
const ROOF_FROM = 16;             // the shed roof begins this far up a shed road, so half of each road is in the open
const TURN = 0.085;               // rad/s: about half a turn in 40 s
const CRAWL = 2.2;                // m/s on shed roads
export const YARD_CLEAR = R + STALL + 10;   // the ground is levelled this far round the turntable

const seg = (x, y, th, len) => ({ i: 0, x, y, th, len, k: 0, h0: 0, h1: 0, ends: [[], []], piece: 'yard', sw: null, leg: null, stops: [] });
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));   // `to`, by the shorter way round

/**
 * Where a layout's yard stands: the middle of the turntable is where the lines of the two
 * approach roads cross. { pos (world), x, y, out (the angle the shed roads fan about, layout
 * coordinates), arrive, depart: { seg, th (heading at the table end, towards the table) } }.
 */
export function yardPlace(track, def) {
  const end = label => {
    const item = track.labels[label];
    if (!item || item.id !== 'TTE') throw new Error(`yard: "${label}" is not a TTE piece`);
    const s = item.paths.b[0], p = pose(s, s.len);
    return { seg: s, x: p.x, y: p.y, th: p.th };
  };
  const a = end(def.arrive), b = end(def.depart);
  const ux = Math.cos(a.th), uy = Math.sin(a.th), vx = Math.cos(b.th), vy = Math.sin(b.th), det = vx * uy - ux * vy;
  if (Math.abs(det) < 0.05) throw new Error('yard: the two roads do not cross');
  const t = (vx * (b.y - a.y) - vy * (b.x - a.x)) / det, x = a.x + ux * t, y = a.y + uy * t;
  for (const e of [a, b]) if (Math.abs(Math.hypot(x - e.x, y - e.y) - R) > 0.3) throw new Error('yard: the roads do not end at the edge of a 96-stud turntable');
  return { pos: new THREE.Vector3(x, TRACK_Y, -y), x, y, out: Math.atan2(y - (a.y + b.y) / 2, x - (a.x + b.x) / 2), arrive: a, depart: b };
}

/** hooks: { leave(train), arrive(train) } tell the game when an engine goes out on the line and when it is back on the table. */
export function buildYard(track, def, style = 'real', hooks = {}) {
  const at = yardPlace(track, def), group = new THREE.Group();
  const n = def.stalls || 6;
  // The shed roads, fanned away from the line.
  const roads = [];
  const road = (angle, len, shed) => roads.push({ angle, len, shed, seg: seg(at.x + R * Math.cos(angle), at.y + R * Math.sin(angle), angle, len), engine: null });
  for (let i = 0; i < n; i++) road(at.out + (i - (n - 1) / 2) * FAN, STALL, true);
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
  // The roundhouse over the far end of the shed roads: back and end walls, a pitched roof with
  // a smoke vent over each road, and a pillar between each pair of doorways.
  const shed = roads, a0 = shed[0].angle - FAN / 2, r0 = R + ROOF_FROM, r1 = R + STALL + 2.5;
  const tris = { brick: [], slate: [] };
  const quad = (list, a, b, c, d) => list.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z);
  const EAVE = 6.4, RIDGE = 8.2, rm = (r0 + r1) / 2;
  for (let i = 0; i < n; i++) {
    const a = a0 + i * FAN, b = a + FAN;
    quad(tris.slate, world(r0, a, EAVE + 0.5), world(r0, b, EAVE + 0.5), world(rm, b, RIDGE), world(rm, a, RIDGE));
    quad(tris.slate, world(rm, a, RIDGE), world(rm, b, RIDGE), world(r1, b, EAVE), world(r1, a, EAVE));
    quad(tris.brick, world(r1, a, -0.3), world(r1, b, -0.3), world(r1, b, EAVE), world(r1, a, EAVE));           // back wall
    quad(tris.brick, world(r0, a, 5.5), world(r0, b, 5.5), world(r0, b, EAVE + 0.5), world(r0, a, EAVE + 0.5)); // over the doorway
    const vent = box(fixed, iron, 1.1, 1.3, 2.4, 0, 0, 0);
    vent.position.copy(world(rm - 4, a + FAN / 2, RIDGE + 0.2)); vent.rotation.y = a + FAN / 2;
  }
  for (let i = 0; i <= n; i++) {
    const a = a0 + i * FAN, p = box(fixed, brick, 0.8, 6.4, 0.8, 0, 0, 0);
    p.position.copy(world(r0, a, 2.9)); p.rotation.y = a;
    if (i > 0 && i < n) continue;
    quad(tris.brick, world(r0, a, -0.3), world(r1, a, -0.3), world(r1, a, EAVE), world(r0, a, EAVE + 0.5));     // end wall
    tris.brick.push(...[world(r0, a, EAVE + 0.5), world(r1, a, EAVE), world(rm, a, RIDGE)].flatMap(v => [v.x, v.y, v.z]));   // its gable
  }
  for (const [name, mat] of [['brick', brick], ['slate', slate]]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(tris[name], 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; fixed.add(m);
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
  // Where an engine stands on a shed road: half in at the door.
  const parkAt = (eng, r) => R + Math.min(ROOF_FROM + 2, r.len - 2 - eng.len / 2);
  /** Stand an engine (a loaded vehicle) on the first free shed road: its Train, or null if it is too long for the table. */
  function addEngine(vehicle, smoke = null) {
    const len = vehicle.userData.length, free = [1, 4, 2, 3, 0, 5].map(i => roads[i]).find(r => r && !r.engine);
    if (len > 2 * R - 1 || !free) return null;
    const train = new Train(track, [vehicle], []);
    Object.assign(train, { auto: false, accidents: false, smoke, service: 'light', duty: 'light engine', status: 'on shed' });
    const eng = { train, len, road: free, rho: 0, nose: engines.length % 2 ? 1 : -1, e: 1 };
    eng.rho = parkAt(eng, free);
    free.engine = eng;
    lineUp(eng, free, true);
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
  // What the engine asked for is waiting on, for its status line: the player sees their turn.
  const coming = () => (away && away.train.path.some(e => e.seg === at.arrive.seg) ? away : null);
  const turn = () => (job && job.eng !== wanted ? `next off shed, once ${job.eng.train.name} is clear of the turntable`
    : !job && coming() ? `next off shed, once ${coming().train.name} has come on to the turntable` : 'next off shed');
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

  function update(dt) {
    for (const eng of engines) if (eng !== job?.eng) rest(eng, dt);
    if (wanted && wanted !== job?.eng && engines.includes(wanted)) say(wanted, turn());
    // The engine out on the line. Once the road on shed is the end of its route, the table is
    // set for it and made part of that route, so it runs straight on.
    if (!joined) away = out.find(e => e.train.path.some(p => p.seg === at.arrive.seg)) || out[0] || null;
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
        const eng = away;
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
    }
    if (!job) {
      trip -= dt;
      if (wanted) wait = 0;
      if ((wait -= dt) > 0 || !engines.length) return;
      if (away && away.train.path.some(e => e.seg === at.arrive.seg)) return;      // keep the table for the engine coming on shed
      const asked = engines.includes(wanted) ? wanted : null, eng = asked || pick(engines);
      if (asked) wanted = null;
      if (asked || (!out.length && trip <= 0)) job = { kind: 'leave', eng, from: eng.road, step: 'fetch' };
      else {
        const free = roads.filter(r => !r.engine);
        if (!free.length) return;
        job = { kind: 'move', eng, from: eng.road, to: pick(free), step: 'fetch', flip: Math.random() < 0.6 };
      }
      job.aim = nearer(eng.road.angle);
      say(eng, 'waiting for the turntable');
    }
    const { eng } = job;
    if (job.step === 'centre') {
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
      // The table stays put until the engine's tail is off it.
      if (eng.train.s - eng.len > 2 * R + 1) { table.engine = null; job = null; wait = 20 + Math.random() * 30; trip = 90 + Math.random() * 60; }
    } else if (drive(eng, parkAt(eng, job.to), dt)) {
      lineUp(eng, job.to, true);
      say(eng, 'on shed');
      job = null; wait = 25 + Math.random() * 35;
    }
  }

  return { group, engines, roads, table, at, addEngine, update, call, holds: train => engines.some(e => e.train === train), setStyle: lay, get job() { return job; }, get away() { return (away || out[0])?.train || null; }, get out() { return out.map(e => e.train); }, hurry() { wait = 0; trip = Math.min(trip, 0); } };
}
