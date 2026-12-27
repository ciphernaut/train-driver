---
name: failing-tests-can-eat-memory
description: a failing assert on a train, block or piece of track once ate all memory and killed every agent; tests import tests/assert.mjs, and a doubtful test runs in a capped scope
metadata:
  type: feedback
---

A test that fails while comparing a train, a block, a piece of track or a model can take all the
machine's memory: Node writes both sides of the failed comparison out in full and passes them
between its processes, and such a thing reaches the whole world. On 2026-12-28 one failing
`assert.equal(block.owner, null)` had the kernel's out-of-memory killer stop the Paseo service six
times (03:08 to 08:37), with every agent in it; to the user it looked like an agent that had
stalled overnight, and they were not pleased.

**Why:** the Paseo service stops as a whole when any process in it is killed for memory, so one
test run takes down every agent on the machine, which the project forbids ("do not stop other
workloads").

**How to apply:** every test file imports `assert` from `tests/assert.mjs`, never `node:assert`
(it keeps both sides of a big comparison out of the error; a test fails if a file does otherwise).
Run a test that is new, hanging or just changed together with the engine in a scope with a
ceiling: `systemd-run --user --scope -q -p MemoryMax=3G -p MemorySwapMax=0 timeout -s KILL 200 node
--test-reporter=tap tests/<file>.test.mjs` (see `docs/agents/checking.md`). If a session or a
subagent dies without a trace, look for `oom-kill` in `journalctl --since <time> | grep -i oom`
before anything else, and do not run the same thing again uncapped. See [[process-scaled-to-change]].
