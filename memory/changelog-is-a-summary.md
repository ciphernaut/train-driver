---
name: changelog-is-a-summary
description: The in-game list of changes is a brief summary by area, not a list of each change
metadata:
  type: feedback
---

The list of changes the player sees on the loading screen (`src/changelog.js`) is to be summarised "a little lot more": "less individual details, e.g. Thornfield: added new sites and improved scenery" (the user, 2026-12-27, after seeing entries of four and five detailed lines).

**Why:** the player wants to know that an area changed, not read an inventory.

**How to apply:** one line for each area that changed, three lines an entry at most, about 70 characters a line; fold a further change to the same area into its line. The detail goes in the commit message. `tests/changelog.test.mjs` holds the limits.
