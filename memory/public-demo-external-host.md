---
name: public-demo-external-host
description: a public demo goes on an external static host from a clean copy, never a tunnel or port into this machine
metadata:
  type: feedback
---

When the user wants the game shown publicly, host it on an external static host (an
upload of a clean copy), never by exposing this machine: no tunnels (cloudflared, ngrok),
no port forwarding, no `serve.mjs` on a public address.

**Why:** the user said so (2026-12-25): they asked for free external hosting, not something
that "exposes this host" while attacks are rife. Also `serve.mjs` treats tunnelled requests
as local, so it would hand out `.env` (the Sketchfab token) and accept writes.

**How to apply:** build the copy from `git archive HEAD index.html src packs assets voices`
plus `node_modules/three` (build, examples, LICENSE) moved to `lib/three/` with the import map
in the copy's `index.html` pointed there (hosts drop a folder named `node_modules` on upload:
tmp.now did, and nothing loaded), leave out `train-br01` (29 MB, not a
default), check it loads locally, zip it, and give it to the user to upload; publishing is
theirs to do. Look at any folder before deleting it, even under `scratch/`.
