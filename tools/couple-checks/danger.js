// A train taken past a signal at danger meets the train ahead in the first world: gently (buffers meet,
// nobody is off), then too hard (both are off the rails).
//   PORT=8126 PAGE_EVAL_TIMEOUT=600000 tools/page-eval.sh 'trains=2&crane=off&yard=off' tools/couple-checks/danger.js
// (No crane, so that a train off the rails lies where it fell.) `clashes` is not 0: buffer to buffer, the
// two stand on one piece of track.
const h = await import('/tools/couple-checks/helper.mjs');
const { game } = h, { failed, want } = h.checks();
await h.frames();
const a = game.train, b = game.trains.find(t => t !== a), last = () => game.meetings.at(-1);

Object.assign(b, { auto: false, throttle: 0, brake: 1 });
game.run(60);
want(h.drive(a, 12, 2400, () => a.waiting && a._blocker === b), 'driven round, it is held behind the other');
await h.frames();
const heldBy = a._blocker?.name;
want(a.waiting, 'it is held at the signal');
want(a.passDanger() === true, 'it may pass the signal');

h.drive(a, 3, 900, () => game.meetings.length > 0 || a.derailed);
h.halt(a);
await h.frames();
const gentle = { kind: last()?.kind, gapM: (a.spanOf(b)?.from ?? NaN) - a.s };
want(last()?.kind === 'jolt' && last().by === a.name && last().into === b.name, 'the gentle meeting is a jolt, and says who met whom');
want(!a.derailed && !b.derailed, 'nobody is off the rails');
want(Math.abs(gentle.gapM - 0.6) < 0.05, `they stand buffers to buffers (${gentle.gapM} m)`);
want(a.danger === true, 'it is still passing at danger');

// Back for room to get its speed up: that takes it out of the section it had passed into, so it is held, and passes, again.
const from = a.s;
h.drive(a, -3, 200, () => a.s <= from - 120);
h.halt(a);
if (!a.danger) {
  want(h.drive(a, 3, 300, () => a.waiting), 'it is held at the signal again');
  want(a.passDanger() === true, 'it may pass the signal again');
}
const met = game.meetings.length;
h.drive(a, 6.5, 120, () => a.derailed);
await h.frames();
const hard = { kind: last()?.kind, off: [a, b].filter(t => t.derailed).map(t => t.name), speed: last()?.speed };
want(game.meetings.length === met + 1 && hard.kind === 'accident' && hard.speed > 5, `the hard meeting is an accident (${hard.kind} at ${hard.speed} m/s)`);
want(a.derailed?.minor && b.derailed?.minor, 'both are off the rails, the small kind');
want(a.derailed?.into === b.name && b.derailed?.into === a.name, 'each names the other');
want(a.danger === false, 'it is passing at danger no more');
return { ok: !failed.length, failed, heldBy, gentle, hard, clashes: game.clashes };
