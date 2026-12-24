---
name: memory-lives-in-repo
description: "Project memory for train-driver is kept in the repo's memory/ folder so every Paseo agent can read and add to it"
metadata:
  node_type: memory
  type: feedback
  originSessionId: aa1b5d93-e6b3-4812-84d4-badaafad8d17
  modified: 2026-12-24T05:12:58.497Z
---

Memory for the train-driver project lives in `memory/` inside the repo (`/home/paseo/projects-train-driver/memory/`), committed to git, so agents on other providers (Codex, OpenCode) share it. The user asked for this on 2026-12-24: "ensure your 'memories' are persisted in this project folder itself and sharable with the other paseo agents".

**Why:** Claude's default memory directory is under `~/.claude/` and invisible to other agents and to anyone cloning the repo.

**How to apply:** Claude's memory path for this project is a symlink to the repo folder, so writing memory the usual way lands in the repo. Commit memory changes like any other useful change ([[commit-by-default]]). Because the folder is shared and committed, never put secrets or personal details in it. `AGENTS.md` tells other agents how to read and add entries.
