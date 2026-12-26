---
name: standalone-engine
description: The user is leaning towards moving to a standalone 3D engine after the third world's cut, and why
metadata:
  type: project
---

The user said (2026-12-26) that "we are almost (after this cut) at the point of using a stand
alone 3d game engine to properly enjoy more detailed graphics", and that the other motive is "to
import a lot more freely usable assets, jam pack the world with them and make it more livid ...
some more commerce and industrial areas, and my favourite: industrial decay". No decision yet and
no engine chosen. Claude's suggestion (not the user's): finish this cut in the browser, then a
short trial in Godot (one line, one train, a dozen imported assets) before committing.

**Why:** imported, textured models are where the browser hurts (the one imported engine is
18 MB), and decay wants texture and lighting our flat-coloured generated models cannot give.

**How to apply:** keep packs plain glTF plus a manifest and keep the rules (track, driving,
sound) free of three.js, so they carry over; do not start a port unasked. The asset licence
rules stay the same in any engine: see [[asset-sourcing]]. Wanted themes for later worlds:
commerce, industry, industrial decay. Also wanted (same day): a walking-holiday feel, with
trails between points of interest, inns and stone footbridges (built in the third world: see
[[third-world]]).
