import { test } from 'node:test';
import assert from './assert.mjs';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { locate } from '../src/layout.js';
import { buildTrack, makeGround, segFrame } from '../src/world.js';
import { narrowOnly, carries } from '../src/gauge.js';
import { buildBlocks } from '../src/signals.js';
import { buildPackVehicle, Train } from '../src/train.js';
import { WORLDS } from '../src/worlds.js';
import { layout as LINE, terrain as LAND } from '../generators/mine-test-line.mjs';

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
