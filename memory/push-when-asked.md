---
name: push-when-asked
description: "Never push" means never push unasked; when the user explicitly asks to push or publish to GitHub, do it
metadata:
  type: feedback
---

The default is not to push, deploy or publish. When the user explicitly asks ("publish to github", "push it"), that is the permission: run `npm run secrets`, then push (`git push origin master:main`; the local branch is `master`, GitHub's is `main`).

**Why:** on 2026-12-26 the user asked to publish to GitHub and an agent refused twice, reading "never push" as absolute. The user: "the default is not to push it unless explicitly asked."

**How to apply:** don't push on your own initiative, or because a plan or task finished. Do push when the user asks in their own words, without asking them to run it themselves. A push to `main` also deploys the Vercel demo; that is expected. See [[commit-by-default]].
