---
name: new-players-open-thornfield
description: a player who has chosen no world opens in the third world; tools keep to the first
metadata:
  type: project
---

The user (2026-12-26): "we should also make the new world the default for new players". A player
with no stored choice opens in Thornfield Main Line (`FIRST_OPENED` in `src/worlds.js`).

**Why:** the third world is the one the user is building out and wants people to see first. See [[third-world]].

**How to apply:** `tools/shot.sh` and `tools/page-eval.sh` add `scene=scene-ashby-vale` when a query
names no scene, so the documented checks stay on the first world; a new tool that opens the game
must do the same or name its scene. Ashby Vale's own choices are folded away on the settings panel.
