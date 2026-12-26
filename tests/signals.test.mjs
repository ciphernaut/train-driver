// Where signals stand and which way they face (src/signals.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTrack, segFrame } from '../src/world.js';
import { locate, DEFAULT_LAYOUT } from '../src/layout.js';
import { buildBlocks, updateSignals } from '../src/signals.js';
import { THREE_LINES } from './fixtures/three-lines.mjs';

const signalled = layout => { const track = buildTrack(layout); buildBlocks(track, locate(track, 'start'), []); return track; };
const frame = sig => { const f = segFrame(sig.seg, sig.d, sig.dir, {}); return { pos: f.pos.clone(), tan: f.tan.clone(), side: f.side.clone() }; };

test('three lines: each line is signalled for its own traffic, and the middle line both ways', () => {
  const track = signalled(THREE_LINES);
  const up = locate(track, 'up'), mid = locate(track, 'mid'), down = locate(track, 'start');
  assert.equal(up.seg.fwd, up.dir, 'the up line runs the way it was laid');
  assert.deepEqual([!!down.seg.both, !!mid.seg.both, !!up.seg.both], [false, true, false]);
  const rev = track.signals.filter(s => s.rev);
  assert.ok(rev.length >= 4, `signals facing the other way on the middle line: ${rev.length}`);
  assert.ok(rev.every(s => s.last.both));
  // The up line's signals face trains coming the way it is laid: none faces the down line's way there.
  const upSegs = new Set(); for (let seg = up.seg, n = 0; n < 400 && seg; n++) { upSegs.add(seg); seg = seg.ends[1].find(c => c.seg.leg !== 'branch')?.seg; }
  const onUp = track.signals.filter(s => upSegs.has(s.last));
  assert.ok(onUp.length >= 2 && onUp.every(s => s.dir === 1 && !s.rev), `${onUp.length} on the up line`);
});

test('a junction signal has an arm for each way off, and plain signals and ways in have none', () => {
  const track = signalled(THREE_LINES);
  const of = id => track.signals.filter(s => s.junction?.some(a => a.sw.id === id));
  for (const id of ['aOut', 'cOut', 'bOut', 'dOut']) assert.equal(of(id).length, 1, id);
  for (const id of ['aJoin', 'cJoin', 'bJoin', 'dJoin']) assert.equal(of(id).length, 0, id);
  assert.ok(track.signals.some(s => !s.junction && s.protects.kind === 'plain'));
  // The arm shows only when the signal is clear and the points lie for the branch.
  const sig = of('aOut')[0], b = sig.protects, me = { claims: new Set([b]) };
  updateSignals(track);
  assert.equal(sig.route, -1);
  b.owner = me; b.via = sig.last; b.sw.state = 'branch';
  updateSignals(track);
  assert.deepEqual([sig.clear, sig.route], [true, 0]);
  b.sw.state = 'straight';
  updateSignals(track);
  assert.deepEqual([sig.clear, sig.route], [true, -1]);
});

test('no signal stands between the two sets of points of a crossover, and neighbours stand abreast', () => {
  for (const layout of [THREE_LINES, DEFAULT_LAYOUT]) {
    const track = signalled(layout);
    assert.ok(track.signals.every(s => s.last.block.kind === 'plain'));
    const at = track.signals.map(frame);
    for (let i = 0; i < at.length; i++) for (let j = 0; j < at.length; j++) {
      if (i === j || at[i].tan.dot(at[j].tan) < 0.9) continue;
      const dv = at[j].pos.clone().sub(at[i].pos), along = Math.abs(dv.dot(at[i].tan)), across = Math.abs(dv.dot(at[i].side));
      assert.ok(!(along > 6 && along < 40 && across < 20), `signals ${along.toFixed(0)} m apart along the line, ${across.toFixed(1)} m across`);
    }
  }
});

test('the default line has no signal facing against its traffic', () => {
  const track = signalled(DEFAULT_LAYOUT);
  assert.equal(track.signals.filter(s => s.rev).length, 0);
  assert.equal(track.segments.filter(s => s.both).length, 0);
});
