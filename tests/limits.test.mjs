// Speed limits and where their boards stand (src/limits.js), and how a world's signals are drawn (src/worlds.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneLayout } from '../tools/scene-layout.mjs';
import { buildTrack } from '../src/world.js';
import { compile, locate, pose } from '../src/layout.js';
import { TABLE_R, shedPlace } from '../src/shed.js';
import { buildBlocks } from '../src/signals.js';
import { curveLimit, boardMph, bothUnits, speedBoards, MPH } from '../src/limits.js';
import { signalStyle, WORLDS } from '../src/worlds.js';

test('a board says miles an hour in fives, never more than the limit', () => {
  assert.equal(boardMph(22), 45);                 // 49.2 mph
  assert.equal(boardMph(20 / MPH), 20);
  assert.equal(boardMph(19.9 / MPH), 15);
  assert.equal(boardMph(1), 5);
  assert.equal(bothUnits(10), '36 km/h · 22 mph');
  assert.equal(curveLimit({ k: 0 }), Infinity);
  assert.ok(Math.abs(curveLimit({ k: -1 / 50 }) - 10) < 1e-9);
});

test('a limit of its own must be a positive number', () => {
  for (const limit of [0, -4.5, '4.5', NaN, Infinity]) {
    assert.throws(() => compile({ runs: [{ limit, pieces: 'BUF@b S16 BUF' }], stops: [] }), /limit/, `${limit}`);
  }
  assert.doesNotThrow(() => compile({ runs: [{ pieces: 'BUF@b S16 BUF' }], stops: [] }));
});

test('a run may post a limit of its own: the speed on every piece of it, and one board where a train meets it', () => {
  assert.equal(curveLimit({ k: 0, limit: 4.5 }), 4.5);
  assert.equal(curveLimit({ k: 1 / 50, limit: 4.5 }), 4.5);
  assert.ok(Math.abs(curveLimit({ k: 1 / 2, limit: 4.5 }) - 2) < 1e-9, 'a sharper curve still holds it lower');
  const net = compile({ runs: [{ pieces: 'BUF@b S16*4 SW144L:in S16*4 BUF' }, { from: 'in.branch', limit: 4.5, pieces: 'S16*4 R144L S16*2 BUF' }], stops: [] });
  const mine = net.segments.filter(s => s.limit !== undefined);
  assert.deepEqual([mine.length, new Set(mine.map(s => s.limit)).size, mine[0].limit], [8, 1, 4.5]);
  assert.ok(net.segments.filter(s => s.sw).every(s => s.limit === undefined), 'the points are the run\'s they are laid in');
  // (Its points are sharper than the line, so they have a board of their own: the run's is the lower one after it.)
  assert.deepEqual(speedBoards(net).filter(b => b.seg.limit).map(b => [b.seg, b.d, b.dir, b.mph]), [[mine[0], 0, 1, 10]]);
});

test('the shed\'s loop: a board where a train turns in to it, and one off the table that stands clear of the pit', () => {
  const track = world('scene-thornfield'), at = shedPlace(track, track.layout.yard);
  const boards = speedBoards(track).filter(b => b.seg.limit);
  assert.deepEqual(boards.map(b => b.mph), [10, 10]);
  const [on, off] = boards;
  assert.ok(track.switches.find(x => x.id === 'shedIn').legs.branch.at(-1).ends[1].some(c => c.seg === on.seg));
  assert.equal(off.seg, at.depart.seg);
  const p = pose(off.seg, off.d);
  assert.ok(Math.hypot(p.x - at.x, p.y - at.y) >= TABLE_R + 1, 'back from the edge of the pit');
});

const world = id => {
  const track = buildTrack(sceneLayout(id));
  buildBlocks(track, locate(track, 'start'), []);
  return track;
};

test('Thornfield: a board at the start of each run of slow curves, and none inside a run', () => {
  const track = world('scene-thornfield'), boards = speedBoards(track);
  assert.ok(boards.length > 30 && boards.length < 160, `${boards.length} boards`);
  for (const b of boards) {
    assert.ok((b.seg.k || b.seg.old || b.seg.limit) && !b.seg.yard, 'a board stands at a curve of the running lines, on disused track or where a run has its own limit');
    assert.equal(b.mph, boardMph(curveLimit(b.seg)));
    assert.ok(b.mph < 45 && b.mph % 5 === 0);
    assert.ok(b.d === 0 || b.d === b.seg.len);
    // The piece before it is not a curve as slow: that one would carry the board.
    const prev = b.seg.ends[b.dir > 0 ? 0 : 1].find(c => c.seg.leg !== 'branch')?.seg;
    if (prev?.k || prev?.old || prev?.limit) assert.ok(boardMph(curveLimit(prev)) > b.mph);
  }
  assert.equal(new Set(boards.map(b => `${track.segments.indexOf(b.seg)}:${b.dir}`)).size, boards.length, 'no two boards at one place');
});

test('semaphores in Thornfield, colour lights in the steelworks and Ashby Vale, unless the player or the address says', () => {
  assert.equal(signalStyle('scene-thornfield'), 'semaphore');
  assert.equal(signalStyle('scene-steelworks'), 'lights');
  assert.equal(signalStyle('scene-ashby-vale'), 'lights');
  assert.equal(signalStyle('scene-somewhere-new'), 'semaphore');
  assert.equal(signalStyle(undefined), 'lights');                       // the plain built-in world
  assert.equal(signalStyle('scene-steelworks', 'semaphore'), 'semaphore');
  assert.equal(signalStyle('scene-thornfield', 'lights'), 'lights');
  assert.equal(signalStyle('scene-thornfield', 'lights', 'semaphore'), 'semaphore');
  assert.equal(signalStyle('scene-thornfield', 'nonsense', 'nonsense'), 'semaphore');
  assert.deepEqual(WORLDS.filter(w => w.old).map(w => w.id), ['scene-ashby-vale']);
});

test('a road that only joins the line has a ground signal; the running lines have none', () => {
  const track = world('scene-thornfield');
  const ground = track.signals.filter(s => s.ground);
  assert.ok(ground.length >= 3 && ground.length < track.signals.length / 4, `${ground.length} of ${track.signals.length}`);
});

test('Thornfield\'s disused line: ten miles an hour on every piece of it, a board at each way on, and its signals relics', async () => {
  const { buildSignals } = await import('../src/signals.js');
  const { OLD_LIMIT, OLD_TIP } = await import('../src/limits.js');
  const track = world('scene-thornfield'), old = track.segments.filter(s => s.old);
  const lengthM = old.reduce((a, s) => a + s.len, 0);
  assert.ok(lengthM > 1800 && lengthM < 2800, `${Math.round(lengthM)} m of old track`);
  assert.ok(OLD_TIP > OLD_LIMIT * 2, 'room between the limit and coming off');
  for (const s of old) assert.ok(curveLimit(s) <= OLD_LIMIT);
  assert.equal(curveLimit({ k: 0, old: true }), OLD_LIMIT);
  // The rail explorers (Gadfly, light and on tyres; Brass Halcyon, held up by its gyroscope) stand three times the limit; anything else a little over twice.
  const { oldTip } = await import('../src/limits.js'), { ROSTER } = await import('../src/roster.js');
  const explorers = ['train-loco-prop', 'train-loco-gyro'];
  for (const id of explorers) assert.equal(oldTip(ROSTER[id]), OLD_LIMIT * 3, id);
  for (const [id, e] of Object.entries(ROSTER)) if (!explorers.includes(id)) assert.equal(oldTip(e), OLD_TIP, id);
  assert.equal(oldTip(null), OLD_TIP);
  // The points at each end are the running line's own, and sound.
  for (const id of ['foundryIn', 'foundryOut']) assert.ok(!track.switches.find(x => x.id === id).legs.straight.some(s => s.old), id);
  const boards = speedBoards(track).filter(b => b.seg.old);
  assert.ok(boards.length >= 2 && boards.length <= 8, `${boards.length} boards on the old line`);
  for (const b of boards) assert.equal(b.mph, 10);
  // One stands at the way in off the east side (the far end is a trailing join: nothing comes in there forwards).
  const leg = track.switches.find(x => x.id === 'foundryIn').legs.branch;
  assert.ok(boards.some(b => leg.includes(b.seg) || leg.some(s => s.ends.flat().some(c => c.seg === b.seg))), 'a board at foundryIn');
  buildSignals(track, null, [], 'semaphore');
  const on = track.signals.filter(s => s.seg.old);
  assert.ok(on.length >= 2, `${on.length} signals on the old line`);
  const dead = on.filter(s => s.dead);
  assert.ok(dead.length >= 1);
  for (const s of dead) { assert.deepEqual(s.head.userData.arms, []); assert.ok(s.protects.segs.every(x => x.old)); }
  for (const s of track.signals) if (!s.seg.old) assert.ok(!s.dead);
});
