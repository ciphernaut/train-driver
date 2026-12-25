import test from 'node:test';
import assert from 'node:assert/strict';
import { straight, gap, solve } from '../generators/closing.mjs';
import { compile } from '../src/layout.js';

test('a straight of any whole number of studs', () => {
  assert.equal(straight(0), '');
  assert.equal(straight(16), 'S16*1');
  assert.equal(straight(47), 'S16*2 S8 S4 S2 S1');
  assert.throws(() => straight(-1));
  assert.throws(() => straight(2.5));
});

test('a five-sided loop is closed to the stud', () => {
  // Headings 0, -67.5, -180, 135, 45: nothing here closes by counting.
  const len = [900, 800, 1200, 500, 700], turn = [6, 10, 4, 8, 4], deg = [0, -67.5, -180, 135, 45];
  const runs = () => [{ pieces: 'S16:start ' + len.map((n, i) => `${straight(n)} R144R*${turn[i]}`).join(' ') }];
  const before = gap(runs(), 'start');
  assert.ok(Math.hypot(...before) > 1);
  const fix = solve(before, [{ deg: deg[1], lo: -700, hi: 2000 }, { deg: deg[3], lo: -400, hi: 2000 }, { deg: deg[2], lo: -30, hi: 30 }, { deg: deg[4], lo: -30, hi: 30 }]);
  [1, 3, 2, 4].forEach((side, i) => { len[side] += fix.d[i]; });
  assert.ok(fix.err < 0.025);
  assert.deepEqual(gap(runs(), 'start'), [0, 0]);
  const net = compile({ runs: runs(), stops: [] });
  assert.deepEqual([net.open.length, net.misses.length], [0, 0]);
});

test('no answer is an error, not a near miss', () => {
  assert.throws(() => solve([0.4, 0.3], [{ deg: 0, lo: 0, hi: 5 }, { deg: 90, lo: 0, hi: 5 }]), /no whole-stud lengths/);
});
