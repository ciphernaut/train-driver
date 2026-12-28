import { test } from 'node:test';
import assert from './assert.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { locate } from '../src/layout.js';
import { buildTrack, buildTrackMesh, makeGround, segFrame, TRACK_Y } from '../src/world.js';
import { narrowOnly, carries } from '../src/gauge.js';
import { buildBlocks } from '../src/signals.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { WORLDS } from '../src/worlds.js';
import { boreFor, boreProfile, buildTunnels } from '../src/tunnel.js';
import { LEVER, MINE, mineParts, mineField, depthAt, thinRock, rockNoise, lampSpots, leverReach, viewIn, boredAt, mapHides } from '../src/mine.js';
import { tunnelPlaces } from '../src/map.js';
import { buildLevers } from '../src/levers.js';
import { buildMines, MINE_LAMPS } from '../src/mine-look.js';
import { layout as LINE, terrain as LAND } from '../generators/mine-test-line.mjs';

globalThis.addEventListener ??= () => {};   // src/input.js, which the cameras read, listens for keys as it loads
const { CameraRig, MODES } = await import('../src/cameras.js');

/** A line and its land, as the game makes them. */
const world = (layout = LINE, terrain = LAND) => { const track = buildTrack(layout); return { track, ground: makeGround(track, [], terrain) }; };
/** A place set out from a label: that far along, that far to the right. */
const at = (track, label, along = 0, off = 0) => { const l = locate(track, label, along), f = segFrame(l.seg, l.d, l.dir, {}); return { x: f.pos.x + f.side.x * off, z: f.pos.z + f.side.z * off }; };

test('the mine test line is sound, by the tool a layout author runs', () => {
  const run = spawnSync(process.execPath, ['tools/check-layout.mjs', 'generators/mine-test-line.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /every end is joined/);
});
test('it is a scene pack in no list of worlds, and the pack holds the line and its hill as they are now', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-mine-test/manifest.json', import.meta.url), 'utf8'));
  assert.equal(pack.kind, 'scene');
  assert.deepEqual(pack.scene.layout, LINE);
  assert.deepEqual(pack.scene.terrain.hills, LAND.hills);
  assert.equal(WORLDS.some(w => w.id === 'scene-mine-test'), false);
});
test('the yard is in the open, everything narrow is under the hill, and the tunnel begins at the mouth', () => {
  const { track, ground } = world(), tunnel = p => ground.at(p.x, p.z, {}).tunnel;
  for (const l of ['start', 'steam', 'ch', 'mine', 'exchange', 'steamRoad']) assert.equal(tunnel(at(track, l)), false, l);
  for (const l of ['canary', 'railEnd', 'j1', 'j2', 'ore', 'lost', 'worked']) assert.equal(tunnel(at(track, l)), true, l);
  for (const seg of track.segments.filter(narrowOnly)) for (const d of [0, seg.len / 2, seg.len]) { const p = segFrame(seg, d, 1, {}).pos; assert.equal(ground.at(p.x, p.z, {}).tunnel, true, seg.piece); }
  for (const seg of track.segments.filter(s => !carries(s, 'narrow'))) { const p = segFrame(seg, seg.len / 2, 1, {}).pos; assert.equal(ground.at(p.x, p.z, {}).tunnel, false, seg.piece); }
  assert.equal(tunnel(at(track, 'mouth', -3)), false);
  assert.equal(tunnel(at(track, 'mouth', 3)), true);
});
test('the charging road lies beside the exchange siding, one track spacing off', () => {
  const { track } = world(), a = at(track, 'exchange'), b = at(track, 'steamRoad');
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 4.592) < 0.01);
});
test('a hill says it is a mine, and the ground knows which mine a place is under', () => {
  const { track, ground } = world(), [hill] = ground.hills, ore = at(track, 'ore'), start = at(track, 'start');
  assert.equal(hill.mine.name, 'Test level');
  assert.equal(ground.mineAt(ore.x, ore.z), hill);
  assert.equal(ground.mineAt(start.x, start.z), null);
  const { mine, ...plainHill } = LAND.hills[0], plain = world(LINE, { hills: [plainHill] });
  assert.equal(plain.ground.mineAt(ore.x, ore.z), null);
  assert.equal(world(LINE, {}).ground.mineAt(0, 0), null);
});
const stock = gaugesM => buildPackVehicle({ id: 'test-both', kind: 'train', train: { lengthM: 6, gaugesM } }, new THREE.Group());
test('driven by hand with the points set, an engine that changes gauge comes to rest in the ore cavern, and backs out holding nothing of the mine', () => {
  const track = buildTrack(LINE);
  buildBlocks(track, locate(track, 'start'));
  for (const [id, way] of [['mine', 'branch'], ['j1', 'straight'], ['j2', 'straight']]) { const sw = track.switches.find(s => s.id === id); sw.mode = sw.state = way; }
  const t = new Train(track, [stock([1.435, 0.861])], []);
  t.service = 'light'; t.auto = false;
  t.place(locate(track, 'start', 5)); t.update(0);
  const within = new Set(track.segments.filter(narrowOnly).map(seg => seg.block));
  assert.equal(within.size, 1);                         // all the mine's narrow track, its points and their roads: one section, one train
  const been = new Set(), run = s => { for (let i = 0; i < s * 20; i++) { t.update(0.05); for (const seg of t.standsOn()) been.add(seg); t.throttle = Math.abs(t.speed) < 2 ? 0.3 : 0; } };
  run(300);
  assert.ok(been.has(track.labels.ore.at.seg) && t.speed === 0 && !t.derailed, t.status);
  assert.equal(t.vehicles[0].userData.gauge, 'narrow');
  assert.ok(track.labels.lost.at.seg.block.owner === t);        // in the ore cavern it holds the dead ends too
  t.dir = -1; run(300);
  assert.ok(!t.derailed && t.standsOn().every(seg => !carries(seg, 'narrow')), t.status);
  assert.equal(t.vehicles[0].userData.gauge, 'standard');
  assert.equal(track.labels.ore.at.seg.block.owner, null);
});

/** The mine of a line and its land: its parts, mouths, problems and field. */
function mineOf(layout = LINE, terrain = LAND) {
  const { track, ground } = world(layout, terrain), [hill] = ground.hills;
  const env = { covered: (x, z) => ground.at(x, z, {}).tunnel, within: (x, z) => ground.mineAt(x, z) === hill, hill: (x, z) => ground.at(x, z, {}).hill, boreFor };
  const made = mineParts(track, hill.mine, env);
  return { track, ground, hill, env, ...made, field: mineField(made.parts, made.mouths) };
}
/** Every half metre of every gallery: the frame there and the bore. */
const alongGalleries = m => m.parts.filter(p => p.kind === 'gallery').flatMap(p => {
  const out = [];
  for (let d = p.d0; d <= p.d1; d += 0.5) out.push({ f: segFrame(p.seg, d, 1, {}), bore: boreFor(p.seg) });
  return out;
});

test('no rock on any road: the whole bore is open along every gallery, junctions and caverns too', () => {
  const m = mineOf();
  for (const { f, bore } of alongGalleries(m)) {
    assert.ok(m.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
    assert.ok(m.field.roof(f.pos.x, f.pos.z) >= bore.crown - 0.05);
    for (const [across, high] of boreProfile(bore)) for (const s of [-1, 1]) {
      assert.ok(m.field.roof(f.pos.x + f.side.x * s * across * 0.98, f.pos.z + f.side.z * s * across * 0.98) >= high - 0.05);
    }
  }
});
test('a plain gallery is exactly the bore', () => {
  const m = mineOf(), on = (off) => { const p = at(m.track, 'lost', 0, off); return m.field.sd(p.x, p.z); }, mid = at(m.track, 'lost');
  assert.ok(Math.abs(on(0) + 2.25) < 0.02 && Math.abs(on(2.25)) < 0.05 && Math.abs(on(-2.25)) < 0.05 && on(2.6) > 0.3);
  assert.ok(Math.abs(m.field.roof(mid.x, mid.z) - 5.4) < 0.02);
});
test('at a junction the two roads are in one room, with a bay for the lever each side of the toe', () => {
  const m = mineOf();
  for (const id of ['j1', 'j2']) {
    const sw = m.track.switches.find(s => s.id === id), toe = segFrame(sw.legs.straight[0], 0, 1, {});
    for (const s of [-1, 1]) {
      const spot = toe.pos.clone().addScaledVector(toe.side, s * LEVER.out).addScaledVector(toe.tan, -LEVER.back);
      assert.ok(m.field.sd(spot.x, spot.z) <= -1.5, `${id}: the bay on side ${s}`);
      assert.ok(m.field.inside(spot.x, 1.5, spot.z, 0.3));
      // Drawn out 4 m back from there, narrowing: 1.1 m round half way, 0.6 m at its end, and rock beyond.
      const back = b => { const p = toe.pos.clone().addScaledVector(toe.side, s * LEVER.out).addScaledVector(toe.tan, -b); return m.field.sd(p.x, p.z); };
      assert.ok(Math.abs(back(3) + 1.1) < 0.03 && Math.abs(back(5) + 0.6) < 0.03 && back(5.7) > 0.05, `${id}: the bay's tail on side ${s}: ${back(3).toFixed(2)}, ${back(5).toFixed(2)}, ${back(5.7).toFixed(2)}`);
    }
    const a = segFrame(sw.legs.straight[0], 6, 1, {}).pos, b = segFrame(sw.legs.branch.at(-1), sw.legs.branch.at(-1).len, 1, {}).pos;
    assert.ok(m.field.sd((a.x + b.x) / 2, (a.z + b.z) / 2) < -1, `${id}: between the roads`);
  }
});
test('a cavern is as wide and as high as the scene says, and eases in from the bore', () => {
  const m = mineOf(), sd = (label, along, off) => { const p = at(m.track, label, along, off); return m.field.sd(p.x, p.z); }, roof = label => { const p = at(m.track, label); return m.field.roof(p.x, p.z); };
  assert.ok(sd('canary', 0, 6) < -0.9 && sd('canary', 0, -6) < -0.9 && Math.abs(roof('canary') - 9) < 0.05);
  assert.ok(sd('ore', 0, 8) < -0.9 && sd('ore', 0, -8) < -0.9 && Math.abs(roof('ore') - 11) < 0.05);
  assert.ok(sd('canary', -14, 3.1) < 0 && sd('canary', -14, 3.4) > 0);       // where it begins, it is the standard bore (3.2 m)
  assert.deepEqual(m.problems, []);
});
test('the roof is everywhere at least a metre under the hillside', () => {
  const m = mineOf();
  for (const p of m.parts) for (const [x, z] of p.line) if (m.field.roof(x, z) > 0) assert.ok(m.ground.at(x, z, {}).hill - m.field.roof(x, z) > 1);
});
test('one mouth, at the label, pointing out; and depth runs from nothing there to full 25 m in', () => {
  const m = mineOf(), mouth = at(m.track, 'mouth');
  assert.equal(m.mouths.length, 1);
  assert.ok(Math.hypot(m.mouths[0].x - mouth.x, m.mouths[0].z - mouth.z) < 3);
  assert.equal(m.env.covered(m.mouths[0].x + 5 * m.mouths[0].tx, m.mouths[0].z + 5 * m.mouths[0].tz), false);
  const depth = (label, along = 0) => { const p = at(m.track, label, along); return depthAt(m.field, m.mouths, p.x, p.z); };
  assert.equal(depth('start'), 0);
  assert.equal(depth('mouth', -4), 0);
  assert.equal(depth('mouth', -1.5), 0);          // 0.4 m outside the mouth's plane: without the rule about the plane, 0.014 there and more further out
  for (const [off, want] of [[0.1, false], [-0.1, true]]) assert.equal(m.env.covered(m.mouths[0].x + off * m.mouths[0].tx, m.mouths[0].z + off * m.mouths[0].tz), want);   // the mouth is where the tunnel begins, to a hand's breadth: the portal stands there
  assert.equal(depth('ore'), 1);
  let last = 0;
  for (let a = 0; a <= 40; a += 1) { const d = depth('mouth', a); assert.ok(d >= last - 1e-9 && d - last < 0.09); last = d; }
  assert.equal(last, 1);
});
test('a camera is in the mine a metre into the rock, and not over the hill nor outside the mouth', () => {
  const m = mineOf(), ore = at(m.track, 'ore'), wall = at(m.track, 'lost', 0, 2.25 + 0.8), far = at(m.track, 'lost', 0, 2.25 + 3), out = at(m.track, 'mouth', -6);
  assert.equal(m.field.holds(ore.x, 3, ore.z), true);
  assert.equal(m.field.holds(ore.x, 40, ore.z), false);
  assert.equal(m.field.holds(wall.x, 2, wall.z), true);
  assert.equal(m.field.holds(far.x, 2, far.z), false);
  assert.equal(m.field.holds(out.x, 2, out.z), false);
});
test('a cavern that cannot be is left out and said, and the mine is still made', () => {
  const odd = caverns => mineOf(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Odd', caverns } }] });
  const none = odd([{ name: 'lost label', near: 'nowhere', alongM: 0, lengthM: 20, halfM: 6, crownM: 8 }]);
  assert.equal(none.problems.length, 1);
  assert.match(none.problems[0], /cavern "lost label"/);
  assert.equal(none.parts.some(p => p.kind === 'cavern'), false);
  assert.ok(none.parts.some(p => p.kind === 'gallery'));
  const open = odd([{ name: 'in the yard', near: 'exchange', alongM: 0, lengthM: 20, halfM: 6, crownM: 8 }]);
  assert.match(open.problems[0], /cavern "in the yard"/);
});
test('a cavern the hill does not cover is left out and said: too high over its line, or only at its sides', () => {
  const odd = crownM => mineOf(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Odd', caverns: [{ name: 'high', near: 'ore', alongM: -14, lengthM: 34, halfM: 9, crownM }] } }] });
  // The hill is 17.97 m at its lowest over that line and 15.53 m at its lowest 9 m to a side.
  for (const crownM of [40, 15]) {
    const m = odd(crownM);
    assert.equal(m.problems.length, 1);
    assert.match(m.problems[0], /cavern "high".*hill/);
    assert.equal(m.parts.some(p => p.kind === 'cavern'), false);
    assert.ok(m.parts.some(p => p.kind === 'gallery'));
  }
  assert.deepEqual(odd(14).problems, []);
  assert.equal(odd(14).parts.filter(p => p.kind === 'cavern').length, 1);
});
const EDGE = { runs: [{ gauge: 'narrow', pieces: 'BUF@b S16*10 NSW36L:p S16*12 S16:far S16*4 BUF' }, { from: 'p.branch', gauge: 'narrow', pieces: 'S16*12 S16:side S16*4 BUF' }], stops: [] };
test('points that lie across the mouth are said, and still no rock stands on either road', () => {
  const m = mineOf(EDGE, { hills: [{ near: 'p', alongM: 38, radiusM: 60, heightM: 40, mine: { name: 'Edge', caverns: [] } }] });
  assert.ok(m.problems.some(p => /points "p" lie across the mouth/.test(p)));
  for (const { f, bore } of alongGalleries(m)) assert.ok(m.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
  for (const p of m.parts.filter(q => q.kind === 'gallery')) for (const d of [p.d0 + 0.01, p.d1 - 0.01]) { const q = segFrame(p.seg, d, 1, {}).pos; assert.equal(m.env.covered(q.x, q.z), true); }
});
const TWO = gauge => ({ runs: [{ ...gauge, pieces: 'BUF@b S16*8 SW144L:in S16*30 S16:a S16*10 BUF' }, { from: 'in.branch', ...gauge, pieces: 'RS144R S16*27 S16:b S16*10 BUF' }], stops: [] });
const OVER_A = { hills: [{ near: 'a', alongM: 0, radiusM: 90, heightM: 40, mine: { name: 'Two roads', caverns: [] } }] };
test('two standard roads side by side are in one room; two narrow ones have a sliver between them, which is said', () => {
  const std = mineOf(TWO({}), OVER_A), a = at(std.track, 'a'), b = at(std.track, 'b');
  assert.ok(Math.abs(Math.hypot(a.x - b.x, a.z - b.z) - 4.592) < 0.01);
  assert.ok(std.field.sd((a.x + b.x) / 2, (a.z + b.z) / 2) < -0.85);
  assert.deepEqual(thinRock(std.parts, std.field), []);
  const narrow = mineOf(TWO({ gauge: 'narrow' }), OVER_A), thin = thinRock(narrow.parts, narrow.field);
  assert.ok(thin.length >= 1 && thin.every(t => t.lengthM >= MINE.run));
  for (const { f, bore } of alongGalleries(narrow)) assert.ok(narrow.field.sd(f.pos.x, f.pos.z) <= -bore.half + 0.05);
  assert.deepEqual(thinRock(mineOf().parts, mineOf().field), []);        // the nose at a junction is not a sliver
});
test('a long mine is asked about quickly', () => {
  const m = mineOf(), t0 = Date.now();
  for (let i = 0; i < 200000; i++) m.field.sd(m.field.box.x0 + (i % 400) * 0.7, m.field.box.z0 + Math.floor(i / 400) * 0.4);
  assert.ok(Date.now() - t0 < 4000);
});
test('nothing outside the mouth is in the mine, as far out as the gallery is drawn on and beyond', () => {
  const m = mineOf(), [mouth] = m.mouths;
  for (let out = 0.05; out < 14; out += 0.05) for (const across of [-2, 0, 2]) {
    const x = mouth.x + mouth.tx * out - mouth.tz * across, z = mouth.z + mouth.tz * out + mouth.tx * across;
    assert.ok(m.field.sd(x, z) > 0 && m.field.roof(x, z) === 0, `${out.toFixed(2)} m out`);
    assert.equal(depthAt(m.field, m.mouths, x, z), 0);
    if (out > MINE.grace + 0.01) assert.equal(m.field.holds(x, 2, z), false, `${out.toFixed(2)} m out`);
  }
});
test('the mouth is found wherever it falls, on a joint of two pieces or just past one', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*3 S16:joint S16*6 BUF' }], stops: [] }), joint = at(track, 'joint').x;
  // The mine beyond the joint, its mouth facing back, and the mine before it, its mouth facing on.
  for (const way of [-1, 1]) for (const past of [-1.5, -0.5, -0.03, -0.015, -0.01, 0, 0.001, 0.01, 0.015, 0.0195, 0.021, 0.03, 0.4, 0.9, 1.5]) {
    const { mouths, parts } = mineParts(track, {}, { covered: x => (x - joint - past) * way < 0, within: () => true, hill: () => 40, boreFor }), say = `${past} m past the joint, facing ${way}`;
    assert.equal(mouths.length, 1, say);
    assert.ok(Math.abs(mouths[0].x - joint - past) < 0.03 && Math.abs(mouths[0].tx - way) < 1e-9, say);
    assert.ok(parts.every(p => p.line.length === p.halves.length && p.line.length > 1));
  }
});
test('the field, which looks only round about, answers as one that walks every span would', () => {
  const m = mineOf(), { box, sd } = m.field;
  const plain = (x, z) => {
    let best = Infinity;
    for (const { line, halves } of m.parts) {
      let near = Infinity, half = 0;                          // the nearest place on this part's line, and the half-width there
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < near) { near = d; half = halves[i - 1] + (halves[i] - halves[i - 1]) * t; }
      }
      best = Math.min(best, near - half);
    }
    return best;
  };
  for (let x = box.x0 - 90; x < box.x1 + 90; x += 7.3) for (let z = box.z0 - 90; z < box.z1 + 90; z += 6.1) {
    if (m.mouths.some(q => Math.hypot(x - q.x, z - q.z) < 12)) continue;
    assert.ok(Math.abs(sd(x, z) - plain(x, z)) < 1e-9);
  }
});
test('a mine with nothing in it, or a cavern with a figure missing, throws nothing', () => {
  const bare = mineField([]);
  assert.equal(bare.sd(0, 0), Infinity);
  assert.equal(bare.roof(0, 0), 0);
  assert.equal(bare.holds(0, 2, 0), false);
  assert.equal(depthAt(bare, [], 0, 0), 0);
  const m = mineOf(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Odd', caverns: [{ name: 'no length', near: 'ore', halfM: 6, crownM: 8 }] } }] });
  assert.equal(m.problems.length, 1);
  assert.match(m.problems[0], /cavern "no length"/);
});
test('where the tunnel goes on under another hill the mine ends, and that is no mouth', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*3 S16:joint S16*6 BUF' }], stops: [] }), joint = at(track, 'joint').x;
  const { mouths, parts } = mineParts(track, {}, { covered: () => true, within: x => x > joint + 2.5, hill: () => 40, boreFor });
  assert.deepEqual(mouths, []);
  const west = Math.min(...parts.flatMap(p => p.line.map(([x]) => x)));
  assert.ok(west > joint + 2.5 && west < joint + 2.5 + MINE.step);
});
test('a cavern that runs past the end of its track is left out and said, by a little or by a lot', () => {
  for (const lengthM of [60, 43.2]) {                          // 42.7 m of track from where it begins to the buffers' end
    const m = mineOf(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Odd', caverns: [{ name: 'ore', near: 'ore', alongM: -14, lengthM, halfM: 9, crownM: 8 }] } }] });
    assert.deepEqual(m.problems, ['cavern "ore": runs past the end of the track']);
    assert.equal(m.parts.some(p => p.kind === 'cavern'), false);
    assert.ok(m.parts.some(p => p.kind === 'gallery') && m.parts.some(p => p.kind === 'bay'));
  }
});
test('a short mine open at both ends is rock outside each mouth, and is said', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*6 S16:mid S16*6 BUF' }], stops: [] }), mid = at(track, 'mid');
  const short = long => mineParts(track, {}, { covered: x => Math.abs(x - mid.x) < long / 2, within: () => true, hill: () => 40, boreFor });
  for (const long of [3, 6, 9]) {
    const { parts, mouths, problems } = short(long), field = mineField(parts, mouths);
    assert.equal(mouths.length, 2);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /^mouths [\d.]+ m apart face away from each other/);
    assert.ok(field.sd(mid.x, mid.z) < -3);
    for (const m of mouths) for (const out of [0.1, 1, 3, 5, 8]) {
      const x = m.x + m.tx * out, z = m.z + m.tz * out;
      assert.ok(field.sd(x, z) > 0, `${long} m long, ${out} m out`);
      assert.equal(depthAt(field, mouths, x, z), 0);
    }
  }
  assert.deepEqual(short(12).problems, []);
});
test('beside the centre line the depth rises from nothing at the plane of the mouth, with no step', () => {
  const m = mineOf(), [q] = m.mouths;
  for (const side of [-2, 2]) {
    const depth = far => depthAt(m.field, m.mouths, q.x - q.tx * far - q.tz * side, q.z - q.tz * far + q.tx * side);
    assert.ok(depth(0) < 1e-6 && depth(0.1) > 0 && depth(0.1) < 0.02);
    for (let far = -1; far < 12; far += 0.1) {
      assert.ok(Math.abs(depth(far + 0.1) - depth(far)) <= 0.02, `${far.toFixed(1)} m in`);
      if (far >= 1) assert.ok(Math.abs(depth(far) - Math.hypot(far, side) / 25) < 1e-9);
    }
  }
});
test('where two mouths that face the same way are staggered, the depth on the road past the other does not fall to nothing, and does not step', () => {
  for (const [apart, on] of [[3.5, 5], [4.6, 5], [3.5, 3]]) {
    const bore = { half: 2.25, spring: 3.4, crown: 5.4 }, road = (x, z) => ({ kind: 'gallery', line: [[x - MINE.out, z], [80, z]], halves: [2.25, 2.25], ...bore });
    const mouths = [{ x: 0, z: 0, tx: -1, tz: 0, ...bore }, { x: on, z: apart, tx: -1, tz: 0, ...bore }], field = mineField([road(0, 0), road(on, apart)], mouths);
    let last = 0;
    for (let x = 0; x < 30; x += 0.05) {
      const depth = depthAt(field, mouths, x, 0);
      assert.ok(Math.abs(depth - last) <= 0.02, `${apart} m aside, ${on} m on: ${last.toFixed(3)}, then ${depth.toFixed(3)} at ${x.toFixed(2)} m in`);
      assert.ok(x < 1 || depth > 0.03, `${apart} m aside, ${on} m on: ${depth.toFixed(3)} at ${x.toFixed(2)} m in`);
      last = depth;
    }
  }
});

// --- the mine, drawn ----------------------------------------------------------
const built = (layout = LINE, terrain = LAND) => { const w = world(layout, terrain); return { ...w, mines: buildMines(w.track, w.ground), tunnels: buildTunnels(w.track, w.ground) }; };
/** Every vertex of some meshes, in the world. */
function vertices(meshes) {
  const out = [], p = new THREE.Vector3();
  for (const m of meshes) { m.updateMatrixWorld(true); const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) out.push(p.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld).clone()); }
  return out;
}
/** Where a level plane, `high` over the datum, cuts the triangles of some meshes (every copy of one that has many): both ends and the middle of each cut. */
function cuts(meshes, high) {
  const out = [], y = TRACK_Y + high, own = new THREE.Matrix4(), mat = new THREE.Matrix4();
  for (const m of meshes) {
    m.updateMatrixWorld(true);
    const { index, attributes: { position: a } } = m.geometry, n = index ? index.count : a.count;
    for (let k = 0; k < (m.isInstancedMesh ? m.count : 1); k++) {
      mat.copy(m.matrixWorld);
      if (m.isInstancedMesh) { m.getMatrixAt(k, own); mat.multiply(own); }
      for (let i = 0; i < n; i += 3) {
        const t = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(a, index ? index.getX(i + j) : i + j).applyMatrix4(mat)), ends = [];
        for (let j = 0; j < 3; j++) { const p = t[j], q = t[(j + 1) % 3]; if ((p.y < y) !== (q.y < y)) ends.push(p.clone().lerp(q, (y - p.y) / (q.y - p.y))); }
        if (ends.length === 2) out.push(ends[0], ends[1], ends[0].clone().lerp(ends[1], 0.5));
      }
    }
  }
  return out;
}
/** Every 0.25 m of every piece of track: where it is, and its bore. */
const everyTrack = track => track.segments.flatMap(seg => Array.from({ length: Math.ceil(seg.len * 4) + 1 }, (_, i) => ({ pos: segFrame(seg, Math.min(i / 4, seg.len), 1, {}).pos, bore: boreFor(seg) })));
const nearestTrack = (line, v) => { let best = Infinity, bore = null; for (const q of line) { const d = Math.hypot(v.x - q.pos.x, v.z - q.pos.z); if (d < best) { best = d; bore = q.bore; } } return { d: best, bore }; };
/** How high a bore is, so far from the middle of its road: 0 outside its walls. */
function boreTop(across, bore) {
  const p = boreProfile(bore).slice(1);
  for (let i = 1; i < p.length; i++) { const [a, ya] = p[i - 1], [b, yb] = p[i]; if (across <= a && across >= b) return ya + (yb - ya) * (a - across) / (a - b); }
  return 0;
}
/** At each level, no cut of the meshes called `name` is inside the bore of the road nearest to it, by more than is allowed, m. */
function clearOfRoads(w, name, levels, allowed = 0.05) {
  const line = everyTrack(w.track), meshes = w.mines.children.filter(o => o.name === name);
  for (const high of levels) {
    const found = cuts(meshes, high);
    assert.ok(found.length > 20, `${name} at ${high} m: only ${found.length} points to look at`);
    for (const v of found) { const { d, bore } = nearestTrack(line, v); assert.ok(boreTop(d + allowed, bore) <= high + allowed, `${name} at ${high} m: ${d.toFixed(2)} m from the middle of a road`); }
  }
}
const LEVELS = [0.5, 1.5, 3, 3.5, 4.5, 4.7, 4.75, 4.8, 5.2];    // the walls; over 3 m the roof, and a cap through an engine's; from 4.7 to 4.8 the bend of a narrow bore's arch, where the roof comes nearest
// (The rock is allowed 5 mm. Cut every 0.02 m from 3 to 5.6 m it clears every bore by 10 mm or more, the least at 4.78 m; with no corner settled away from the wall it stands 29 mm inside one, at 4.74 m.)

test('a scene with no mine has nothing drawn for one, and its tunnel is lined as ever', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8')).scene;
  const w = world(pack.layout, pack.terrain), mines = buildMines(w.track, w.ground);
  assert.equal(mines.children.length, 0);
  assert.deepEqual(mines.userData.mines, []);
  assert.equal(mines.userData.at({ x: 0, y: TRACK_Y + 2, z: 0 }), null);
  assert.equal(mines.userData.depth({ x: 0, y: TRACK_Y + 2, z: 0 }), 0);
  assert.ok(buildTunnels(w.track, w.ground).children.some(o => o.material.color.getHex() === 0x2b2624));
});
test('the test mine is one cave of a size a tablet can draw, and the tunnel leaves its lining to it', () => {
  const { mines, tunnels } = built(), caves = mines.children.filter(o => o.name === 'cave');
  assert.equal(caves.length, 1);
  const tris = caves[0].geometry.index ? caves[0].geometry.index.count / 3 : caves[0].geometry.attributes.position.count / 3;
  assert.ok(tris > 4000 && tris < 40000, `${tris} triangles`);
  assert.equal(caves[0].material.side, THREE.FrontSide);
  assert.equal(caves[0].material.envMapIntensity, 0);
  assert.equal(tunnels.children.some(o => o.material.color.getHex() === 0x2b2624), false);
  assert.ok(tunnels.children.some(o => o.material.color.getHex() === 0x6b6358));          // the portal, in rock
});
test('no wall of the cave stands on a road or across the mouth, and no timber is inside the bore at any height', () => {
  const w = built(), [{ mouths: [mouth] }] = w.mines.userData.mines;
  clearOfRoads(w, 'cave', LEVELS, 0.005);
  clearOfRoads(w, 'sets', LEVELS);
  // One set stands 1 m outside the mouth.
  const out = v => (v.x - mouth.x) * mouth.tx + (v.z - mouth.z) * mouth.tz;
  assert.ok(cuts(w.mines.children.filter(o => o.name === 'sets'), 1.5).some(v => out(v) > 0.5 && out(v) < 1.5 && Math.hypot(v.x - mouth.x, v.z - mouth.z) < 5));
});
test('nor on a road where the rock is thin, nor where points lie across the mouth; and the console is told of both', t => {
  const { mock } = t.mock.method(console, 'warn', () => {});
  clearOfRoads(built(TWO({ gauge: 'narrow' }), OVER_A), 'cave', LEVELS, 0.005);                    // 9 cm of rock between two roads
  const edge = built(EDGE, { hills: [{ near: 'p', alongM: 38, radiusM: 60, heightM: 40, mine: { name: 'Edge', caverns: [] } }] });
  clearOfRoads(edge, 'cave', LEVELS, 0.005);
  clearOfRoads(edge, 'sets', LEVELS);
  for (const say of [/^mine "Two roads": under 1.2 m of rock between two roads/, /^mine "Edge": points "p" lie across the mouth/]) assert.ok(mock.calls.some(c => say.test(c.arguments[0])));
});
test('the first 4.6 m are the portal\'s: the cave has no wall or roof there but behind its face', () => {
  const { track, mines } = built(), [{ mouths: [m] }] = mines.userData.mines, bore = boreFor(track.labels.mouth.at.seg);
  let beyond = 0;
  for (const v of vertices(mines.children.filter(o => o.name === 'cave'))) {
    const high = v.y - TRACK_Y, deep = -((v.x - m.x) * m.tx + (v.z - m.z) * m.tz), across = Math.abs((v.x - m.x) * m.tz - (v.z - m.z) * m.tx);
    if (high < 0.5 || across > 6 || deep > 8) continue;
    if (deep >= MINE.portal) { beyond++; continue; }
    assert.ok(deep > MINE.portal - 1.1, `${deep.toFixed(2)} m in`);                        // no more than one square of the grid reaches back
    assert.ok(across >= bore.half + 0.05 || high >= boreTop(across, bore) + 0.05, `on the portal's face, ${deep.toFixed(2)} m in`);
  }
  assert.ok(beyond > 20);
});
/** The corners of every triangle of a mine's cave, by number, and how far in from its mouth's plane a corner is. */
function caveOf({ mines }) {
  const { geometry } = mines.children.find(o => o.name === 'cave'), { index, attributes: { position: a } } = geometry, [{ mouths: [m] }] = mines.userData.mines;
  const tris = Array.from({ length: index.count / 3 }, (_, i) => [0, 1, 2].map(j => index.getX(3 * i + j)));
  return { tris, at: i => new THREE.Vector3().fromBufferAttribute(a, i), deep: i => -((a.getX(i) - m.x) * m.tx + (a.getZ(i) - m.z) * m.tz) };
}
test('the cave is closed: past the portal every edge is shared by two triangles, once each way', () => {
  const { tris, at, deep } = caveOf(built()), edges = new Map(), place = i => at(i).toArray().map(v => v.toFixed(4)).join();
  for (const t of tris) for (let j = 0; j < 3; j++) {
    const a = t[j], b = t[(j + 1) % 3];
    if (deep(a) < 5.1 || deep(b) < 5.1) continue;
    const key = `${place(a)}|${place(b)}`;
    edges.set(key, (edges.get(key) || 0) + 1);
  }
  let loose = 0;
  for (const [key, n] of edges) if (n !== 1 || edges.get(key.split('|').reverse().join('|')) !== 1) loose++;
  assert.ok(edges.size > 20000);
  assert.equal(loose, 0);
});
test('no tall splinter stands in the roof: none rises more than 2 m within 20 degrees of upright', () => {
  const { tris, at } = caveOf(built());
  let roof = 0, tall = 0;
  for (const t of tris) {
    const [a, b, c] = t.map(at), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), high = [a, b, c].map(v => v.y - TRACK_Y);
    if (Math.min(...high) < 3.4 || n.y > -1e-6) continue;           // the walls end at a springing, 3.4 m at the lowest
    roof++;
    if (-n.y < Math.sin(20 * Math.PI / 180) && Math.max(...high) - Math.min(...high) > 2) tall++;
  }
  assert.ok(roof > 5000, `${roof}`);
  assert.equal(tall, 0);
});
test('one portal stands at the mouth, though a joint of two pieces lies 1.15 m in from it', () => {
  const { mines, tunnels } = built(), [{ mouths: [m] }] = mines.userData.mines, walls = tunnels.children.filter(o => o.material.color.getHex() === 0x6b6358);
  const deep = vertices(walls).map(v => -((v.x - m.x) * m.tx + (v.z - m.z) * m.tz));
  assert.ok(Math.max(...deep) < MINE.portal + 0.21 && Math.min(...deep) > -1.01, `${Math.min(...deep).toFixed(2)} to ${Math.max(...deep).toFixed(2)} m in`);
});
test('the rock\'s noise is smooth, the same for the same place, and uses its range', () => {
  let least = 1, most = 0;
  for (let i = 0; i < 2000; i++) {
    const x = i * 0.137 - 90, y = (i % 60) * 0.1, z = 40 - i * 0.211, n = rockNoise(x, y, z);
    assert.ok(n >= 0 && n <= 1 && n === rockNoise(x, y, z));
    for (const near of [rockNoise(x + 0.05, y, z), rockNoise(x, y + 0.05, z), rockNoise(x, y, z + 0.05)]) assert.ok(Math.abs(near - n) < 0.05);
    least = Math.min(least, n); most = Math.max(most, n);
  }
  assert.ok(least < 0.25 && most > 0.75);
});
test('the cave is under the hillside everywhere, and no rock is pushed further than its roughness', () => {
  const { ground, mines } = built(), [{ field }] = mines.userData.mines;
  for (const v of vertices(mines.children.filter(o => o.name === 'cave'))) {
    assert.ok(ground.at(v.x, v.z, {}).top - v.y > 0.5);
    assert.ok(field.sd(v.x, v.z) < MINE.rough + 0.1);
  }
});
test('the game can ask which mine a place is in, and how deep', () => {
  const { track, mines } = built(), ore = at(track, 'ore'), start = at(track, 'start'), [mine] = mines.userData.mines;
  assert.equal(mines.userData.at({ x: ore.x, y: TRACK_Y + 3, z: ore.z }), mine);
  assert.equal(mines.userData.at({ x: ore.x, y: TRACK_Y + 60, z: ore.z }), null);
  assert.equal(mines.userData.at({ x: start.x, y: TRACK_Y + 3, z: start.z }), null);
  assert.equal(mines.userData.depth({ x: ore.x, y: TRACK_Y + 3, z: ore.z }), 1);
  assert.equal(mine.name, 'Test level');
  assert.equal(mine.lit, false);
});
test('a mine is dark until it is lit; at each mouth stand five curtains facing out and one card facing in', () => {
  const { track, mines } = built(), ore = at(track, 'ore'), p = { x: ore.x, y: TRACK_Y + 3, z: ore.z };
  assert.equal(mines.userData.lit(p), false);
  assert.equal(mines.userData.lit({ x: 0, y: 500, z: 0 }), false);
  const curtains = mines.children.filter(o => o.name === 'curtains'), cards = mines.children.filter(o => o.name === 'card');
  assert.equal(curtains.length, 5);
  assert.equal(cards.length, 1);
  const [mine] = mines.userData.mines, mouth = mine.mouths[0], out = new THREE.Vector3(mouth.tx, 0, mouth.tz), n = new THREE.Vector3();
  for (const c of curtains) {
    assert.ok(c.getWorldDirection(n).dot(out) > 0.95 && c.material.side === THREE.FrontSide && c.material.fog === false);
    // past the first cavern, which is lit and begins 10 m in: between 2 m and 16 m beyond its far end, 12 m past the canary
    const from = at(track, 'canary', 12), far = Math.hypot(c.position.x - from.x, c.position.z - from.z);
    assert.ok(far > 1.5 && far < 16.5, `a curtain ${far.toFixed(1)} m past the cavern`);
  }
  assert.ok(cards[0].getWorldDirection(n).dot(out) < -0.95);
  const box = new THREE.Box3().setFromObject(cards[0]);                                    // half a metre bigger than the standard bore, 6.4 m wide and 6.5 m high
  assert.ok(Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) > 7.35 && box.max.y - TRACK_Y > 6.95);
  mines.userData.update(0.1, { position: new THREE.Vector3(ore.x, TRACK_Y + 3, ore.z) }, { horizon: 0xc3d3e0 });
  assert.equal(cards[0].material.opacity, 1);
  assert.equal(cards[0].material.color.getHex(), 0xc3d3e0);
  mines.userData.update(0.1, { position: new THREE.Vector3(0, 500, 0) }, { horizon: 0xc3d3e0 });
  assert.equal(cards[0].material.opacity, 0);
});
test('with no lit cavern near the mouth the curtains stand at the mouth; they fade with depth, and each before the camera reaches it', () => {
  const { mines } = built(LINE, { hills: [{ ...LAND.hills[0], mine: { name: 'Plain', caverns: [] } }] }), [{ mouths: [m] }] = mines.userData.mines;
  const inM = c => -((c.position.x - m.x) * m.tx + (c.position.z - m.z) * m.tz);
  const curtains = mines.children.filter(o => o.name === 'curtains').sort((a, b) => inM(a) - inM(b));
  assert.deepEqual(curtains.map(c => Math.round(inM(c) * 10) / 10), [4, 7, 10, 13, 16]);
  const from = deep => { mines.userData.update(0.1, { position: new THREE.Vector3(m.x - m.tx * deep, TRACK_Y + 3, m.z - m.tz * deep) }, { horizon: 0xc3d3e0 }); return curtains.map(c => c.material.opacity); };
  const near = (got, want) => got.forEach((o, i) => assert.ok(Math.abs(o - want[i]) < 0.005, `curtain ${i}: ${o.toFixed(3)}, not ${want[i].toFixed(3)}`));
  near(from(-30), [0.32, 0.32, 0.32, 0.32, 0.32]);                                        // from outside: all of it
  near(from(8.5), [0, 0, 0.32 * 0.66 / 2, 0.32 * 0.66, 0.32 * 0.66]);                     // 8.5 of 25 m in, two passed, the third 1.5 m ahead
  near(from(25), [0, 0, 0, 0, 0]);
});
test('in a short mine that ends at buffers no two curtains stand in one place', () => {
  const track = buildTrack({ runs: [{ pieces: 'BUF@b S16*3 S16:in S16*3 BUF' }], stops: [] }), buffers = at(track, 'in', 1000).x;
  const hill = { mine: { name: 'Short', caverns: [] } }, tunnel = x => x > buffers - 6;
  const ground = { hills: [hill], at: x => ({ tunnel: tunnel(x), hill: 40, top: 40 }), mineAt: x => (tunnel(x) ? hill : null) };
  const mines = buildMines(track, ground), along = mines.children.filter(o => o.name === 'curtains').map(c => c.position.x);
  assert.equal(mines.userData.mines[0].mouths.length, 1);
  assert.equal(along.length, 2);                                       // 4 m in, and at the buffers
  assert.ok(along[1] - along[0] > 1.9 && along[1] - along[0] < 2.1, `${along}`);
});

// --- its lamps ------------------------------------------------------------------
test('a lamp in each cavern and one every 22 m of gallery, each hanging in the open', () => {
  const m = mineOf(), lamps = lampSpots(m.parts, m.field);
  const always = lamps.filter(l => l.always), glow = lamps.filter(l => l.glow), plain = lamps.filter(l => !l.always && !l.glow);
  assert.equal(always.length, 1);
  assert.deepEqual(glow.map(l => l.glow), ['#ffb060']);
  const canary = at(m.track, 'canary'), ore = at(m.track, 'ore');
  assert.ok(Math.hypot(always[0].x - canary.x, always[0].z - canary.z) < 4 && Math.abs(always[0].y - 8.4) < 0.01);
  assert.ok(Math.hypot(glow[0].x - ore.x, glow[0].z - ore.z) < 6 && Math.abs(glow[0].y - 10.4) < 0.01);
  assert.ok(plain.length >= 8 && plain.length <= 16, `${plain.length} gallery lamps`);        // 302 m of gallery: 14 places, less those in the two caverns
  for (const l of lamps) assert.ok(m.field.inside(l.x, l.y, l.z, 0.2));
  const caverns = m.parts.filter(p => p.kind === 'cavern').map(p => mineField([p]));
  for (const l of plain) assert.ok(caverns.every(c => c.sd(l.x, l.z) > 0));
});
test('dark, only the first cavern\'s lamp and the ore are alight; lit, every lamp, and four real lights at the nearest', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines, lights = mines.children.filter(o => o.isPointLight && o.name.startsWith('lamp-'));
  assert.equal(MINE_LAMPS, 4);
  assert.equal(lights.length, MINE_LAMPS);
  assert.equal(mine.lamps.filter(l => l.on).length, 2);
  const eye = label => ({ position: new THREE.Vector3(at(track, label).x, TRACK_Y + 3, at(track, label).z) }), day = { horizon: 0xc3d3e0 };
  const burning = () => lights.filter(l => l.intensity > 0).map(l => [l.intensity, l.color.getHex()]).sort((a, b) => a[0] - b[0]);
  mines.userData.update(0.1, eye('lost'), day);                  // from `lost` the two are 64 m and 92 m off
  assert.equal(lights.filter(l => l.intensity > 0).length, 2);
  assert.deepEqual(burning(), [[20, 0xffb060], [60, 0xffb060]]);                          // the ore's, and the first cavern's
  assert.equal(mines.userData.light(true), true);
  assert.equal(mines.userData.lit(eye('lost').position), true);
  assert.ok(mine.lamps.every(l => l.on));
  mines.userData.update(0.1, eye('lost'), day);
  assert.equal(lights.filter(l => l.intensity > 0).length, 4);
  const far = [...mine.lamps].sort((a, b) => eye('lost').position.distanceTo(new THREE.Vector3(a.x, a.y, a.z)) - eye('lost').position.distanceTo(new THREE.Vector3(b.x, b.y, b.z)))[3];
  for (const l of lights) assert.ok(l.position.distanceTo(eye('lost').position) <= eye('lost').position.distanceTo(new THREE.Vector3(far.x, far.y, far.z)) + 0.01);
  mines.userData.update(0.1, eye('ore'), day);
  assert.deepEqual(burning(), [[60, 0xffb060], [60, 0xffb060], [60, 0xffb060], [180, 0xffb060]]);        // lit, the ore's is the strongest: its walls are far off
  mines.userData.light(false);
  mines.userData.update(0.1, eye('lost'), day);
  assert.deepEqual(burning(), [[20, 0xffb060], [60, 0xffb060]]);
  assert.ok(lights.every(l => l.visible));                                                // never hidden, or every shader would be made again
  assert.equal(lights.filter(l => l.intensity > 0).length, 2);
  assert.equal(mine.lamps.filter(l => l.on).length, 2);
});
test('the first cavern\'s lamp has a halo to be seen from the line, the same by day and by night', () => {
  const { track, ground, mines: plain } = built(), mines = buildMines(track, ground, 'real', { glow: new THREE.Texture() }), halos = mines.children.filter(o => o.name === 'halo');
  assert.equal(plain.children.some(o => o.name === 'halo'), false);          // no texture, no halo
  assert.equal(halos.length, 1);
  assert.deepEqual([halos[0].scale.x, halos[0].scale.y, halos[0].material.name], [9, 9, '']);
  for (const dark of [0, 1]) { mines.userData.update(0.1, { position: new THREE.Vector3(0, 9, 0) }, { horizon: 0xc3d3e0, dark }); assert.equal(halos[0].material.opacity, 0.9); }
});
test('the halo is at its lamp when seen from near, and low enough to be seen through the mouth from far off', () => {
  const { track, ground } = built(), mines = buildMines(track, ground, 'real', { glow: new THREE.Texture() }), [mine] = mines.userData.mines, [m] = mine.mouths, halo = mines.children.find(o => o.name === 'halo');
  const from = out => { mines.userData.update(0.1, { position: new THREE.Vector3(m.x + m.tx * out, TRACK_Y + 3, m.z + m.tz * out) }, { horizon: 0xc3d3e0 }); return halo.position.y - TRACK_Y; };
  assert.ok(Math.abs(from(-5) - 8.4) < 1e-9 && Math.abs(from(10) - 8.4) < 1e-9);
  assert.ok(Math.abs(from(40) - 5.5) < 1e-9 && Math.abs(from(300) - 5.5) < 1e-9);
  // From the galleries nothing hides the lamp: there the halo stays on it, however far off.
  const lamp = mine.lamps.find(l => l.always), off = p => Math.hypot(p.f.pos.x - lamp.x, p.f.pos.z - lamp.z), [there] = alongGalleries(mineOf()).sort((a, b) => Math.abs(off(a) - 45) - Math.abs(off(b) - 45)), eye = { x: there.f.pos.x, y: TRACK_Y + 3, z: there.f.pos.z };
  assert.ok(Math.abs(off(there) - 45) < 0.5 && mines.userData.at(eye) === mine);
  mines.userData.update(0.1, { position: new THREE.Vector3(eye.x, eye.y, eye.z) }, { horizon: 0xc3d3e0 });
  assert.ok(Math.abs(halo.position.y - TRACK_Y - 8.4) < 1e-9);
  for (let out = -20, last = from(-20); out < 40; out += 0.5) { const y = from(out); assert.ok(Math.abs(y - last) < 0.08); last = y; }
});
test('a scene with no mine gets no light for one', () => {
  const pack = JSON.parse(fs.readFileSync(new URL('../packs/scene-narrow-test/manifest.json', import.meta.url), 'utf8')).scene, w = world(pack.layout, pack.terrain);
  const mines = buildMines(w.track, w.ground);
  let n = 0; mines.traverse(o => { if (o.isLight) n++; });
  assert.equal(n, 0);
  assert.equal(mines.userData.light(true), true);
});
test('no lamp is in the rock as it is drawn, nor hangs in the way of an engine', () => {
  const { mines } = built(), [mine] = mines.userData.mines, cave = mines.children.find(o => o.name === 'cave'), ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0);
  cave.updateMatrixWorld(true);
  for (const { x, y, z } of mine.lamps) {
    // (Every face of the rock looks into the open: from inside the rock none is met.)
    const say = `at ${x.toFixed(1)}, ${z.toFixed(1)}`, met = [up, up.clone().negate()].map(way => { ray.set(new THREE.Vector3(x, y, z), way); return ray.intersectObject(cave)[0]?.distance; });
    assert.ok(met[0] > 0.2, `${say}: the roof ${met[0]} m over it`);
    assert.ok(Math.abs(met[1] - (y - TRACK_Y - 0.1)) < 0.01, `${say}: the floor ${met[1]} m under it`);
    for (let a = 0; a < 8; a++) { ray.set(new THREE.Vector3(x, y, z), new THREE.Vector3(Math.cos(a * Math.PI / 4), 0, Math.sin(a * Math.PI / 4))); const [wall] = ray.intersectObject(cave); assert.ok(!wall || wall.distance > 0.3, `${say}: rock ${wall?.distance} m beside it`); }
  }
  const fittings = mines.children.find(o => o.name === 'fittings');
  fittings.geometry.computeBoundingBox();
  assert.equal(fittings.count, mine.lamps.filter(l => !l.glow).length);
  for (const l of mine.lamps) if (!l.glow) assert.ok(l.y - TRACK_Y + fittings.geometry.boundingBox.min.y > 4.89, 'Brass Halcyon stands 4.89 m over the datum');
});
test('the ore\'s light and veins are in the colour its cavern says, not a lamp\'s; the halo stays a lamp\'s', () => {
  // (The test line's ore is #ffb060, a lamp's own colour, so here it glows green, and the first cavern glows too.)
  const [first, ore] = LAND.hills[0].mine.caverns, caverns = [{ ...first, glow: '#30d060' }, { ...ore, glow: '#40c0ff' }];
  const { track, ground } = world(LINE, { hills: [{ ...LAND.hills[0], mine: { ...LAND.hills[0].mine, caverns } }] });
  const mines = buildMines(track, ground, 'real', { glow: new THREE.Texture() }), [mine] = mines.userData.mines;
  const lights = mines.children.filter(o => o.isPointLight && o.name.startsWith('lamp-')), day = { horizon: 0xc3d3e0 };
  const eye = label => ({ position: new THREE.Vector3(at(track, label).x, TRACK_Y + 3, at(track, label).z) });
  const burning = () => lights.filter(l => l.intensity > 0).map(l => [l.intensity, l.color.getHex()]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  mines.userData.update(0.1, eye('lost'), day);
  assert.deepEqual(burning(), [[20, 0x30d060], [20, 0x40c0ff]]);                       // dark: both glow, at the ore's strength
  mines.userData.light(true);
  mines.userData.update(0.1, eye('ore'), day);
  const lit = burning();                                                                 // lit: a lamp's at 60 in its own colour, the ore's at 180 in the ore's
  assert.equal(lit.length, MINE_LAMPS);
  for (const [power, colour] of lit) assert.ok(power === 60 ? colour === 0xffb060 : power === 180 && [0x30d060, 0x40c0ff].includes(colour), `${power} ${colour.toString(16)}`);
  assert.ok(lit.some(([power, colour]) => power === 180 && colour === 0x40c0ff), JSON.stringify(lit));
  const veins = mines.children.filter(o => o.name === 'ore').map(o => o.material.color.getHex()).sort((a, b) => a - b);
  assert.deepEqual(veins, [0x30d060, 0x40c0ff]);
  const halos = mines.children.filter(o => o.name === 'halo');
  assert.deepEqual(halos.map(h => h.material.color.getHex()), [0xffb060]);              // the first cavern's lamp burns always: its halo is amber
  assert.equal(mines.children.find(o => o.name === 'fittings').count, mine.lamps.filter(l => !l.glow).length);
  assert.equal(mine.lamps.filter(l => l.glow).length, 2);
});
test('the veins lie on the walls of the ore cavern, in its colour, and are seen through any haze', () => {
  const { mines } = built(), [mine] = mines.userData.mines, veins = mines.children.filter(o => o.name === 'ore'), cavern = mineField([mine.parts.find(p => p.glow)]);
  assert.equal(veins.length, 1);
  const { material } = veins[0], found = vertices(veins);
  assert.deepEqual([material.fog, material.name, material.color.getHex()], [false, '', 0xffb060]);
  assert.ok(found.length > 300, `${found.length} corners`);
  for (const v of found) assert.ok(cavern.sd(v.x, v.z) < MINE.rough + 0.1);
});

// --- the levers ---------------------------------------------------------------
test('a lever in a mine is thrown from inside that mine only; one in the open from anywhere', () => {
  const a = { name: 'a' }, b = { name: 'b' };
  assert.deepEqual([leverReach(null, null), leverReach(a, null), leverReach(a, a), leverReach(null, a), leverReach(b, a)], [true, true, true, false, false]);
});
test('every lever of the test mine stands in the open of a bay, clear of the rock; the yard\'s stand where they did', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines, group = buildLevers(track), p = new THREE.Vector3();
  group.updateMatrixWorld(true);
  for (const id of ['j1', 'j2']) {
    const sw = track.switches.find(s => s.id === id);
    sw.lever.hit.getWorldPosition(p);
    assert.equal(mines.userData.at(p), mine, id);
    assert.ok(mine.field.inside(p.x, 1.1, p.z, 0.3), `${id}: ${mine.field.sd(p.x, p.z).toFixed(2)} m from the rock`);
  }
  for (const id of ['steam', 'mine']) {
    const sw = track.switches.find(s => s.id === id), toe = segFrame(sw.legs.straight[0], 0, 1, {});
    sw.lever.hit.getWorldPosition(p);
    assert.equal(mines.userData.at(p), null, id);
    assert.ok(Math.abs(Math.hypot(p.x - toe.pos.x, p.z - toe.pos.z) - Math.hypot(2.7, 1)) < 0.01, id);
  }
});
test('the points\' own lamp stands in the bay, clear of the rock', () => {
  const { track, mines } = built(), [mine] = mines.userData.mines, p = new THREE.Vector3();
  buildTrackMesh(track).updateMatrixWorld(true);
  for (const id of ['j1', 'j2']) {
    const lamp = track.switches.find(s => s.id === id).lamp;
    new THREE.Box3().setFromObject(lamp).getCenter(p);
    assert.ok(mine.field.inside(p.x, p.y - TRACK_Y, p.z, 0.4), `${id}: ${mine.field.sd(p.x, p.z).toFixed(2)} m from the rock`);     // (0.58 m clear, by a probe)
  }
});
test('each lever in a mine has a bulb over it, and one weak light goes to the junction nearest the camera', () => {
  const { track, mines } = built(), bulbs = mines.children.filter(o => o.name === 'lever-bulbs'), lamps = mines.children.filter(o => o.name === 'lever-lamp');
  buildLevers(track).updateMatrixWorld(true);
  assert.deepEqual([bulbs.length, bulbs[0].count, lamps.length], [1, 2, 1]);
  assert.deepEqual([lamps[0].isPointLight, lamps[0].distance], [true, 7]);
  const mat = new THREE.Matrix4(), hang = [0, 1].map(i => { bulbs[0].getMatrixAt(i, mat); return new THREE.Vector3().setFromMatrixPosition(mat); }), p = new THREE.Vector3();
  for (const lit of [false, true]) for (const id of ['j1', 'j2']) {
    track.switches.find(s => s.id === id).lever.hit.getWorldPosition(p);
    assert.ok(hang.some(b => Math.hypot(b.x - p.x, b.z - p.z) < 0.01 && Math.abs(b.y - TRACK_Y - 2.4) < 0.01), `${id}: a bulb over its lever`);
    const eye = at(track, id, -8);
    mines.userData.light(lit);
    mines.userData.update(0.1, { position: new THREE.Vector3(eye.x, TRACK_Y + 3, eye.z) }, { horizon: 0xc3d3e0 });
    assert.ok(Math.hypot(lamps[0].position.x - p.x, lamps[0].position.z - p.z) < 0.01 && lamps[0].intensity === 8, `${id}: the light is at it, ${lit ? 'lit' : 'dark'}`);
  }
});
test('in a mine every view but the cab, the rear lookout, the free camera and walking goes in ahead of the train, and the rear lookout behind it', () => {
  assert.deepEqual(['chase', 'front', 'trackside', 'side', 'wheels', 'heli', 'circle', 'orbit'].map(viewIn), Array(8).fill('bored'));
  assert.equal(viewIn('tail'), 'behind');
  assert.deepEqual(['cab', 'free', 'walk'].map(viewIn), Array(3).fill('own'));
});
test('the camera stands nine metres ahead of the way the train is going: beyond its tail when it backs, and there always for the rear lookout', () => {
  assert.equal(MINE.ahead, 9);
  for (const [speed, backing] of [[2, false], [0, false], [-2, true]]) assert.deepEqual(boredAt({ s: 100, length: 8, speed, backing }, 'behind'), { s: 83, to: 'tail' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: 2, backing: false }), { s: 100 + MINE.ahead, to: 'front' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: 0, backing: false }), { s: 100 + MINE.ahead, to: 'front' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: -2, backing: true }), { s: 100 - 8 - MINE.ahead, to: 'tail' });
  assert.deepEqual(boredAt({ s: 100, length: 8, speed: -2, backing: false }), { s: 100 - 8 - MINE.ahead, to: 'tail' });
});
test('at eye height there is open gallery all along the test mine', () => {
  const m = mineOf();
  for (const p of m.parts.filter(q => q.kind === 'gallery')) for (let d = p.d0; d <= p.d1; d += 1) {
    const f = segFrame(p.seg, d, 1, {}), roof = m.field.roof(f.pos.x, f.pos.z);
    assert.ok(m.field.inside(f.pos.x, Math.min(MINE.eye, roof - 1), f.pos.z, 0.3));
  }
});
/** The camera views on an engine in the test mine, with no page: { rig, train, ground, mines }. */
function views(label, along) {
  const { track, ground } = world(), mines = buildMines(track, ground), train = new Train(track, [stock([1.435, 0.861])], []);
  train.auto = false;
  train.place(locate(track, label, along));
  train.update(0);
  const rig = new CameraRig(new THREE.PerspectiveCamera(), train, track, { style: {}, addEventListener() {} });
  Object.assign(rig, { ground, mines: { at: p => mines.userData.at(p) } });
  return { rig, train, ground, mines };
}
test('the views themselves stand there, and turn at once to the other end when the train backs', () => {
  const { rig, train } = views('j2', -10), stand = {};
  const there = (s, what) => { train.frameAt(s, stand); assert.ok(rig.camera.position.distanceTo(stand.pos.add(new THREE.Vector3(0, MINE.eye, 0))) < 0.01, what); };
  for (const { id } of MODES) if (viewIn(id) !== 'own') {
    rig.setMode(id);
    rig.update(0.02);
    there(id === 'tail' ? train.s - train.length - MINE.ahead : train.s + MINE.ahead, id);
  }
  rig.setMode('chase');
  rig.update(0.02);
  train.backing = true;
  rig.update(0.02);
  there(train.s - train.length - MINE.ahead, 'backing');
});
test('the free camera is let be in a gallery and a cavern, and put on the hill from in the rock beside, above and below them', () => {
  const { rig, train, ground, mines } = views('j2', -10), field = mines.userData.mines[0].field;
  const put = (label, off, y) => { const p = at(rig.track, label, 0, off); rig.setMode('free'); rig.free.pos.set(p.x, TRACK_Y + y, p.z); rig.update(0); return { y: rig.camera.position.y - TRACK_Y, top: ground.at(p.x, p.z, {}).top + 1.2 - TRACK_Y, sd: field.sd(p.x, p.z) }; };
  for (const [label, off] of [['j2', 0], ['ore', 0], ['ore', 4], ['lost', 1.5]]) assert.equal(put(label, off, 2.5).y, 2.5, label);
  for (const [off, y] of [[4, 2.5], [0, -1.5], [2.2, 5.9], [0, 9]]) {
    const { y: now, top, sd } = put('lost', off, y);
    assert.ok(Math.abs(now - top) < 1e-9, `${off} aside, ${y} up: ${now.toFixed(1)}, the hill ${top.toFixed(1)}, ${sd.toFixed(2)} m from the wall`);
  }
});

// --- the map --------------------------------------------------------------
test('the map draws the first of the way in, and no more of a mine until it is lit', () => {
  assert.deepEqual([mapHides(0, false), mapHides(0.5, false), mapHides(1, false), mapHides(1, true), mapHides(0, true)], [false, false, true, false, false]);
});
test('on the test line the map leaves out both junctions, both dead ends and the ore cavern, and draws the yard and the mouth', () => {
  const { track, mines } = built(), hidden = label => mines.userData.hides(track.labels[label].at.seg);
  assert.deepEqual(['j1', 'j2', 'ore', 'lost', 'worked'].map(hidden), Array(5).fill(true));
  assert.deepEqual(['start', 'exchange', 'steamRoad', 'mouth'].map(hidden), Array(4).fill(false));
  mines.userData.light(true);
  assert.deepEqual(['j1', 'j2', 'ore', 'lost', 'worked'].map(hidden), Array(5).fill(false));
});
test('no tunnel of the test line is left for the map to list: all of it is the mine', () => {
  const { ground } = world();
  assert.ok(ground.tunnels.length > 0);
  assert.deepEqual(tunnelPlaces(ground), []);
  const { mine, ...plainHill } = LAND.hills[0];
  assert.ok(tunnelPlaces(world(LINE, { hills: [plainHill] }).ground).length > 0);          // a plain hill's tunnel is listed as ever
});
