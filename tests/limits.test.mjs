// Speed limits and where their boards stand (src/limits.js), and how a world's signals are drawn (src/worlds.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sceneLayout } from '../tools/scene-layout.mjs';
import { buildTrack } from '../src/world.js';
import { locate } from '../src/layout.js';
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

const world = id => {
  const track = buildTrack(sceneLayout(id));
  buildBlocks(track, locate(track, 'start'), []);
  return track;
};

test('Thornfield: a board at the start of each run of slow curves, and none inside a run', () => {
  const track = world('scene-thornfield'), boards = speedBoards(track);
  assert.ok(boards.length > 30 && boards.length < 160, `${boards.length} boards`);
  for (const b of boards) {
    assert.ok(b.seg.k && !b.seg.yard, 'a board stands at a curve of the running lines');
    assert.equal(b.mph, boardMph(curveLimit(b.seg)));
    assert.ok(b.mph < 45 && b.mph % 5 === 0);
    assert.ok(b.d === 0 || b.d === b.seg.len);
    // The piece before it is not a curve as slow: that one would carry the board.
    const prev = b.seg.ends[b.dir > 0 ? 0 : 1].find(c => c.seg.leg !== 'branch')?.seg;
    if (prev?.k) assert.ok(boardMph(curveLimit(prev)) > b.mph);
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
