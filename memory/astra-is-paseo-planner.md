---
name: astra-is-paseo-planner
description: "Astra 6.3" means the Paseo agent profile "Plan fallback (Astra)" (codex/gpt-6.3-astra), a planning agent, not an image model
metadata:
  type: reference
---

When the user says "Astra 6.3" they mean the Paseo agent profile "Plan fallback (Astra)": provider `codex`, model `gpt-6.3-astra` (user said on 2026-12-24: "paseo agent fallback planner is astra 6.3"). It is a text/coding planner launched with `mcp__paseo__create_agent` after reading `list_profiles`; it does not process images itself.

In the train game project the user wants it involved in the photo-processing part of the workflow; my interpretation is that it plans that pipeline.
