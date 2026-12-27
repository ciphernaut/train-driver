// The assert every test here uses, in place of 'node:assert/strict' itself.
//
// A train, a piece of track, a block or a model reaches the whole world through its references.
// When a comparison of one fails, Node's assert writes both sides out in full for its message, and
// the test runner then passes the error, with both sides in it, from the test's process to its own.
// For a thing that big this takes all the memory the machine has (2026-12-28: one failing
// `assert.equal(block.owner, null)` had the kernel kill the service the agents run in, six times).
//
// So a comparison of anything big is made here, and its failure says what the two were in a few
// words and carries neither of them. Small values go to Node's assert as ever, with its messages.
import real, { AssertionError } from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';

const simple = v => v === null || (typeof v !== 'object' && typeof v !== 'function');

/**
 * Whether a value can be written out: Node writes a thing again in full each time it is met (only a
 * thing inside itself is cut short), so things that hold one another, as a train and its track do,
 * come to far more than their number. Counted here as Node would write them, and given up at `SMALL`
 * or forty deep.
 */
const SMALL = 3000;
export function small(value) {
  const above = new Set();
  let left = SMALL;
  const walk = (v, depth) => {
    if (simple(v) || typeof v === 'function' || above.has(v)) return true;
    if (--left < 0 || depth > 40) return false;
    if (ArrayBuffer.isView(v)) return (left -= v.length) >= 0;
    above.add(v);
    try {
      if (v instanceof Map || v instanceof Set) for (const x of v) if (!walk(x, depth + 1)) return false;
      for (const k of Object.keys(v)) if (!walk(v[k], depth + 1)) return false;
      return true;
    } catch { return false; } finally { above.delete(v); }
  };
  return walk(value, 0);
}

/** A few words for a value that is too big to write out. */
export function brief(v) {
  if (simple(v)) return String(v);
  const kind = v.constructor?.name || 'object', name = [v.name, v.id, v.piece, v.kind].find(x => typeof x === 'string' && x);
  const size = Array.isArray(v) ? v.length : v instanceof Map || v instanceof Set ? v.size : null;
  return `[${kind}${name ? ' ' + name : ''}${size === null ? '' : ' of ' + size}]`;
}

const fail = (operator, message, words, from) => {
  // (Given no operator, or Node adds a comparison of the two sides to the message.)
  const err = new AssertionError({ message: message === undefined ? words : typeof message === 'string' ? message : brief(message), stackStartFn: from });
  err.generatedMessage = message === undefined;
  err.operator = operator;
  return err;
};
const both = (a, b) => small(a) && small(b);

function equal(a, b, message) {
  if (both(a, b)) return real.equal(a, b, message);
  if (!Object.is(a, b)) throw fail('strictEqual', message, `${brief(a)} is not ${brief(b)}`, equal);
}
function notEqual(a, b, message) {
  if (both(a, b)) return real.notEqual(a, b, message);
  if (Object.is(a, b)) throw fail('notStrictEqual', message, `both are ${brief(a)}`, notEqual);
}
function deepEqual(a, b, message) {
  if (both(a, b)) return real.deepEqual(a, b, message);
  if (!isDeepStrictEqual(a, b)) throw fail('deepStrictEqual', message, `${brief(a)} is not the same all through as ${brief(b)}`, deepEqual);
}
function notDeepEqual(a, b, message) {
  if (both(a, b)) return real.notDeepEqual(a, b, message);
  if (isDeepStrictEqual(a, b)) throw fail('notDeepStrictEqual', message, `${brief(a)} is the same all through as ${brief(b)}`, notDeepEqual);
}
/** `ok` with a message that is a train or the like would carry it too. */
function ok(value, message) {
  return real.ok(value, simple(message) || message instanceof Error || small(message) ? message : brief(message));
}

const assert = Object.assign((value, message) => ok(value, message), real, {
  ok, equal, strictEqual: equal, notEqual, notStrictEqual: notEqual,
  deepEqual, deepStrictEqual: deepEqual, notDeepEqual, notDeepStrictEqual: notDeepEqual,
});
assert.strict = assert;
export default assert;
export { AssertionError };
