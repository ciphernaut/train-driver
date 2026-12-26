---
name: process-scaled-to-change
description: scale checks and delegation to the size of the change; land when merged and green; small doc and one-setting changes are done directly
metadata:
  type: feedback
---

The user was kept waiting on 2026-12-26 by process attached to small things, and said so:
"changing one setting shouldnt take 30 minutes!" (a new default hum had been costed with two
12-minute baseline re-records and a measurement round), "please merge soon as i have other work
queued!", "dont add more time to the queue", and "why arent you patching AGENTS.md yourself,
knowing that it is problematic for sub-agents?" (a mechanical split of the file had been handed
to a builder).

**Why:** other work waits on master, and the user watches the clock; a review or a re-record
that changes nothing about what lands is time they pay for.

**How to apply:** land on master as soon as the code is merged with master, the tests pass and
the baseline passes; documentation, reviews of wording and loose ends follow as small commits.
Run reviews beside the builder, not after it. For a tuning constant the user chose by ear, or a
one-line setting: make the change, fix the tests that pin it, run `npm test`, commit; re-record
the baseline item at the next record. Small or mechanical documentation fixes (a moved section,
a corrected sentence, a config line) are done directly by whoever sees them, not delegated.
When giving a time, say what the minutes are made of. (The orchestrator's interpretation: full
per-task review and baseline runs stay for changes to how engines drive, draw or sound.)
