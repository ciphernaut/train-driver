// The engine shed: a turntable with a fan of shed roads under a roundhouse, and a spare engine
// or two that are turned and moved from road to road. It stands by itself: its rails are not
// joined to the running lines, so nothing here touches signalling or the trains on the line.
//
// A layout asks for one with  yard: { at: 'label', alongM, offsetM, stalls }  (where the middle
// of the turntable stands, given like a scene pack's `place`). All of it is worked out here.
// The turntable and its roads are invented pieces, in studs like the rest of the track:
// a 96-stud table (27.6 m: long enough for a Pacific and its tender), shed roads of 112 studs
// set 15 degrees apart, and two 144-stud approach roads that come in at 45 degrees from either
// way along the line (they stop 9 m short of it, at buffers).
import * as THREE from 'three';
import { STUD_M, locate } from './layout.js';
import { segFrame, buildTrackMesh, TRACK_Y, RAIL_TOP } from './world.js';
import { Train } from './train.js';

const R = 48 * STUD_M;            // half the turntable
const STALL = 112 * STUD_M, LEAD = 144 * STUD_M;
const FAN = THREE.MathUtils.degToRad(15);
const ROOF_FROM = 16;             // the shed roof begins this far up a shed road, so half of each road is in the open
const TURN = 0.085;               // rad/s: about half a turn in 40 s
const CRAWL = 2.2;                // m/s on shed roads
export const YARD_CLEAR = R + LEAD + 6;   // the ground is levelled this far round the turntable

const seg = (x, y, th, len) => ({ i: 0, x, y, th, len, k: 0, h0: 0, h1: 0, ends: [[], []], piece: 'yard', sw: null, leg: null, stops: [] });
const turnTo = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));   // `to`, by the shorter way round

/** Where a layout's yard stands: { pos (world), x, y, out (angle away from the line, layout coordinates) }. */
export function yardPlace(track, def) {
  const loc = locate(track, def.at, def.alongM || 0), f = segFrame(loc.seg, loc.d, loc.dir, {});
  const off = def.offsetM || 0, pos = f.pos.clone().addScaledVector(f.side, off);
  const away = f.side.clone().multiplyScalar(Math.sign(off) || 1);
  return { pos, x: pos.x, y: -pos.z, out: Math.atan2(-away.z, away.x) };
}

export function buildYard(track, def, style = 'real') {
  const at = yardPlace(track, def), group = new THREE.Group();
  const n = def.stalls || 6;
  // Roads: the shed roads fanned away from the line, and two approaches slanting back towards it.
  const roads = [];
  const road = (angle, len, shed) => roads.push({ angle, len, shed, seg: seg(at.x + R * Math.cos(angle), at.y + R * Math.sin(angle), angle, len), engine: null });
  for (let i = 0; i < n; i++) road(at.out + (i - (n - 1) / 2) * FAN, STALL, true);
  for (const slant of [-1, 1]) road(at.out + Math.PI + slant * Math.PI / 4, LEAD, false);
  const table = { angle: roads.at(-1).angle, seg: seg(0, 0, 0, 2 * R), group: new THREE.Group(), engine: null };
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
  const shed = roads.filter(r => r.shed), a0 = shed[0].angle - FAN / 2, r0 = R + ROOF_FROM, r1 = R + STALL + 2.5;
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
  // Buffer stops at the end of each approach.
  for (const lead of roads.filter(r => !r.shed)) {
    const stop = box(fixed, red, 0.5, 1.1, 2.6, 0, 0, 0);
    stop.position.copy(world(R + LEAD + 0.4, lead.angle, RAIL_TOP + 0.55)); stop.rotation.y = lead.angle;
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
  // Where an engine stands on a road: half in at the shed door, or just clear of the table in the open.
  const parkAt = (eng, r) => R + (r.shed ? Math.min(ROOF_FROM + 2, r.len - 2 - eng.len / 2) : 4 + eng.len / 2);
  /** Stand an engine (a loaded vehicle) on the first free shed road. False if it is too long for the table. */
  function addEngine(vehicle, smoke = null) {
    const len = vehicle.userData.length, free = [1, 4, 2, 3, 0, 5].map(i => roads[i]).find(r => r && r.shed && !r.engine);
    if (len > 2 * R - 1 || !free) return false;
    const train = new Train({ segments: [], switches: [] }, [vehicle], []);
    Object.assign(train, { auto: false, accidents: false, smoke, name: 'Shed engine', duty: 'on shed', status: 'on shed' });
    const eng = { train, len, road: free, rho: 0, nose: engines.length % 2 ? 1 : -1, e: 1 };
    eng.rho = parkAt(eng, free);
    free.engine = eng;
    lineUp(eng, free, true);
    train.update(0);
    group.add(train.group);
    engines.push(eng);
    return true;
  }

  // What is going on: nothing (waiting), or a move in steps.
  let job = null, wait = 6;
  const drive = (eng, r, to, dt) => {            // run the engine along road r's line to rho = to; true once there
    const t = eng.train, gap = (to - eng.rho) * eng.nose;          // how far to go, forwards positive
    const want = Math.sign(gap) * Math.min(CRAWL, Math.sqrt(2 * 0.25 * Math.abs(gap)) + 0.05);
    const v = Math.abs(gap) < 0.04 ? 0 : THREE.MathUtils.clamp(want, t.speed - 0.5 * dt, t.speed + 0.3 * dt);
    t.dir = v < 0 ? -1 : 1; t.speed = v; t.throttle = v === 0 ? 0 : 0.3; t.brake = v === 0 ? 1 : 0;
    const before = t.s;
    t.update(dt);
    eng.rho += (t.s - before) * eng.nose;
    return v === 0;
  };
  const swing = (to, dt) => {                    // turn the table towards `to`; true once there
    const left = turnTo(table.angle, to) - table.angle, step = Math.sign(left) * Math.min(Math.abs(left), TURN * dt);
    setTable(table.angle + step);
    return Math.abs(left - step) < 1e-4;
  };
  function update(dt) {
    for (const eng of engines) if (eng !== job?.eng) { eng.train.speed = 0; eng.train.update(dt); }
    if (!engines.length) return;
    if (!job) {
      if ((wait -= dt) > 0) return;
      const eng = engines[Math.floor(Math.random() * engines.length)];
      const free = roads.filter(r => !r.engine);
      const to = free[Math.floor(Math.random() * free.length)];
      // Fetch it with whichever end of the table is nearer; send it off turned or not, by chance.
      job = { eng, from: eng.road, to, step: 'fetch', flip: Math.random() < 0.6 };
      job.aim = Math.abs(turnTo(table.angle, eng.road.angle) - table.angle) <= Math.PI / 2 ? eng.road.angle : eng.road.angle + Math.PI;
      eng.train.status = 'waiting for the turntable';
    }
    const { eng } = job;
    if (job.step === 'fetch') {
      eng.train.speed = 0; eng.train.update(dt);
      if (swing(job.aim, dt)) { lineUp(eng, job.from, false); job.step = 'out'; eng.train.status = 'running on to the turntable'; }
    } else if (job.step === 'out') {
      if (drive(eng, job.from, 0, dt)) {
        // On the table: remember which way it faces along the table, then turn for the road it is going to.
        eng.e = eng.nose * (Math.cos(table.angle - job.from.angle) > 0 ? 1 : -1);
        job.from.engine = null; eng.road = null; table.engine = eng;
        const keep = Math.cos(table.angle - job.to.angle) > 0 ? job.to.angle : job.to.angle + Math.PI;   // the shorter turn
        job.aim = job.flip ? keep + Math.PI : keep;
        job.step = 'turn'; eng.train.status = 'on the turntable';
      }
    } else if (job.step === 'turn') {
      eng.train.speed = 0; eng.train.update(dt);
      if (swing(job.aim, dt)) {
        eng.nose = eng.e * (Math.cos(table.angle - job.to.angle) > 0 ? 1 : -1);
        eng.rho = 0;
        lineUp(eng, job.to, false);
        table.engine = null; eng.road = job.to; job.to.engine = eng;
        job.step = 'in'; eng.train.status = job.to.shed ? 'going on shed' : 'coming off shed';
      }
    } else if (drive(eng, job.to, parkAt(eng, job.to), dt)) {
      lineUp(eng, job.to, true);
      eng.train.status = job.to.shed ? 'on shed' : 'standing in the yard';
      job = null; wait = 25 + Math.random() * 35;
    }
  }

  return { group, engines, roads, table, at, addEngine, update, setStyle: lay, get job() { return job; }, hurry() { wait = 0; } };
}
