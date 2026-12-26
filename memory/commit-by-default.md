---
name: commit-by-default
description: "In the train-driver project, commit useful work locally without being asked; push only when asked"
metadata:
  node_type: memory
  type: feedback
  originSessionId: aa1b5d93-e6b3-4812-84d4-badaafad8d17
  modified: 2026-12-24T05:11:58.317Z
---

In the train-driver project, commit useful changes locally as a matter of course, without waiting to be asked (user said on 2026-12-24: "commit everything useful by default").

**Why:** the user had to ask twice for commits after work was already finished and verified.

**How to apply:** after a piece of work is done and checked, commit it locally with a clear message. "Useful" is my reading: source, packs, generators, docs, TODO; not scratch output, secrets (`.env`), or large throwaway downloads. Git identity for this repo is already set locally (sage, proton address). This covers local commits only: still never push or publish without being asked. Keep [[astra-is-paseo-planner]] in mind for generation work.
