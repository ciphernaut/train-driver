---
name: user-plays-over-lan
description: The user views the game from a Debian laptop in Chrome over the local network, not on the machine that serves it
metadata:
  type: user
---

The user opens the game from a separate Debian GNU/Linux laptop, in Chrome, by the serving
machine's network address over plain http (confirmed 2026-12-24). Their 3Dconnexion 3D mouse is
plugged into that laptop, not into the serving machine.

**Why:** a page opened by network address over http is not a "secure context", so browser features
that require one (WebHID for the 3D mouse, and others such as service workers) are missing there
even though they work on `localhost`.

**How to apply:** when a feature needs a secure context, say so up front and give the workaround
(Chrome's `unsafely-treat-insecure-origin-as-secure` flag, an SSH tunnel to `localhost`, or https).
Hardware attached to the laptop cannot be inspected from the serving machine. On Debian, Chrome
also needs a udev rule before it can open a raw HID device.
