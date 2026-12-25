---
name: odd-angles
description: The user wants track at odd angles, not everything aligned north-south and east-west; lay lines out to break up symmetry and uniformity
metadata:
  type: feedback
---

Lay track out at odd angles. On first seeing the steelworks district (2026-12-25) the user said:
"the bulk of the track seems to always be aligned NS or EW, and not enough odd angles. we need
those odd angles to break up the symmetry and uniformity a bit".

With the plant standing (same day) they said again: "remember to break up the straight lines
and parallelism". The works circuit had been a rectangle of parallel roads with every building
square to them; it is now a wedge, and plant that no track serves stands askew.

Asked about doglegs in the long straights they answered: "doglegs might be a bit too much
perhaps? just some subtle curves and meanderings", and of the river and lines: "tracks could
follow contouring of the land". So: sweeping curves of wide radius (R1600) for running lines
and a wandering river, not kinks on corner-radius curves.

**Why:** a rectangle of track with everything square to it looks like a diagram, not a railway.
Square corners were chosen because they make a loop close by counting pieces, which is a
convenience for the builder and not something the user asked for.

**How to apply:** give a new line sides at different headings (corners of 45, 67.5, 112.5
degrees, doglegs part-way along a side), set branches and works at a skew to the main line, and
keep opposite sides from being equal and parallel. Inside a works or yard too: roads that
converge, buildings turned a few degrees off the track unless a track runs into them. A loop that is not square does not close by
counting: solve the straight lengths to the stud (`generators/closing.mjs`). The user spoke of
the steelworks; Ashby Vale and the lines a grown world lays (`src/grow.js`, square corners
only) are as square and have not been changed: ask before reworking those. See [[track-is-l-gauge]]
(pieces may be invented) and [[tight-radii-in-yards]].
