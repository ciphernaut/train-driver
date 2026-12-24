---
name: track-is-l-gauge
description: Track is built from L-gauge pieces defined in studs; new pieces may be invented; pieces may be exported for 3D printing later
metadata:
  type: project
---

The line is laid out from track pieces based on L-gauge geometry
(https://l-gauge.org/wiki/index.php?title=Track_Geometry). The user said on 2026-12-24: "lets make
it l-guage based and free to invent new track pieces as needed. and we may decide to export those
later and print them too". Earlier the same day they said loose inspiration from L-gauge was also
acceptable.

The user also pointed out (same day) that third-party L-gauge pieces exist with wider radii, such
as R104 and R120, both curves and switches, and said "the bigger radius stuff is more realistic
anyway".

The user also asked (same day) for a "looks like lego track option": the game has two track looks,
a realistic one and a studded toy-brick one (`?track=brick`, key K). An agent had earlier assumed
no brick look was wanted; that was wrong. Keep the brick look generic and unbranded (the
project's original-work rule).

**Why:** the user wants the game's track to correspond to physical track they could print and build.

**How to apply:** define piece geometry exactly, in studs (8 mm), apart from rendering. Prefer the wide third-party radii (R104, R120) for the default line. Invent a new
piece when existing ones do not fit, but keep it joinable with standard pieces. Do not make design
choices that would block a later print export. (The stud-to-metre scale and the piece-table idea in
`TODO.md` are an agent's interpretation, not something the user specified.)
