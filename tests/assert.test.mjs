// The tests' own assert (tests/assert.mjs): a failed comparison of something big says so in a few
// words and carries neither side, so the runner has nothing huge to write out or pass on.
import test from 'node:test';
import fs from 'node:fs';
import assert, { small } from './assert.mjs';

const caught = fn => { try { fn(); } catch (err) { return err; } return null; };

test('small values are compared by Node, with its own messages and both sides kept', () => {
  assert.equal(1, 1); assert.deepEqual({ a: [1, 2] }, { a: [1, 2] }); assert.notEqual('a', 'b'); assert.notDeepEqual([1], [2]);
  const err = caught(() => assert.deepEqual({ a: 1 }, { a: 2 }));
  assert.ok(err instanceof assert.AssertionError && err.actual.a === 1 && err.expected.a === 2);
  assert.ok(caught(() => assert.equal(1, 2)).message.includes('1'));
  assert.ok(caught(() => assert.equal({}, {})), 'two small objects alike are still not one object');
});
/** Five thousand things each holding the next, as pieces of track hold their neighbours and a train its models. */
const world = () => { const all = Array.from({ length: 5000 }, (_, i) => ({ piece: 'S' + i })); all.forEach((x, i) => { x.next = all[(i + 1) % all.length]; }); return all; };
test('what reaches thousands of things is too big to write out, and a failed comparison of it carries neither side', () => {
  const all = world(), [a, b] = all;
  assert.ok(!small(a) && !small(all) && small({ x: [1, 2, 3] }) && small(new Float32Array(100)) && !small(new Float32Array(10000)));
  // Plain values are counted too: two long lists of numbers that differ took gigabytes to write out.
  const long = n => Array.from({ length: n }, (_, i) => i);
  assert.ok(small(long(500)) && !small(long(5000)) && !small('x'.repeat(100000)) && small('a few words'));
  assert.ok(caught(() => assert.deepEqual(long(5000), long(5000).reverse())).message.includes('Array of 5000'));
  const mine = new Error('my own');
  assert.ok(caught(() => assert.equal(a, b, mine)) === mine, 'an error given for a message is the one thrown');
  // Forty-eight things, each pair holding the next pair, are few, and still far too much to write out:
  // Node writes a thing again wherever it is met, which here is sixteen million times.
  const pairs = Array.from({ length: 24 }, () => [{}, {}]);
  pairs.forEach((pair, i) => { for (const x of pair) [x.a, x.b] = pairs[i + 1] || []; });
  assert.ok(!small(pairs[0][0]) && caught(() => assert.equal(pairs[0][0], null, 'held')).actual === undefined);
  assert.equal(a, a); assert.notEqual(a, b); assert.deepEqual(a, a);
  for (const [fn, words] of [[() => assert.equal(a, b), '[Object S0] is not [Object S1]'], [() => assert.equal(a, null), 'null'], [() => assert.notEqual(a, a), 'both are'],
    [() => assert.deepEqual(all, []), 'Array of 5000'], [() => assert.deepEqual(new Set([a]), new Set([b])), 'Set of 1'], [() => assert.notDeepEqual(a, a), 'the same all through']]) {
    const err = caught(fn);
    assert.ok(err instanceof assert.AssertionError && err.message.includes(words) && err.message.length < 200, err?.message);
    assert.ok(err.actual === undefined && err.expected === undefined && small(err), 'nothing of either side goes with it');
  }
  assert.equal(caught(() => assert.equal(a, b, 'my own words')).message, 'my own words');
});
test('every test file uses this assert, and none Node\'s own', () => {
  for (const f of fs.readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.test.mjs'))) {
    const text = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(text.includes("from './assert.mjs'") && !text.includes("from 'node:" + 'assert'), f);
  }
});
