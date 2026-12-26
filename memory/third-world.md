---
name: third-world
description: The first world stays as it is; the user's changes to it go into a third world, "Thornfield Main Line", and what they asked for there
metadata:
  type: project
---

The user decided (2026-12-26) to leave the first world (Ashby Vale) alone and build a third world
from it instead, bigger from the start. What they asked for, in their words: twelve sides at odd
headings; "a third fast line between the 2 directional lines, it can then be used by the player in
either direction. switching their train to auto will have it find the next turn back onto the
regular track. so 3 tracks on the main loop, less or more where it makes sense"; Thornfield
brought back unchanged ("I dont really want to mess up thornfield as it looks great"); the works
renamed and feeding the high line; the crane placed centrally "between north and south" and able
to reach either; "the steampunk engine terminated in a park in thornfield which the player can
discover and then take for a drive from there. abandoning it will have it make its way back to its
starting point, probably facing the wrong way then"; "extra wye and operatable turntables".
Later waves: a second crane in larger worlds, and oblique corners for the grown line ("till the
3rd wave").

**Why:** the first world's squareness, the works' distance from Ashby and the crane's long way
round bothered them, but reworking it risked Thornfield.

**How to apply:** do not reshape Ashby Vale's line or move Thornfield's village; put new ideas of
this kind into `scene-thornfield` (`generators/thornfield-line.mjs`). Thornfield's scenery there is
the first world's own, placed from the same labels: keep it so. See [[odd-angles]].

Asked on 2026-12-26 after seeing it: signals that face each line's own traffic, no gantries close
together, junction signals told apart from plain ones; every kind of engine not running to stand
on shed for the player to take; Sedgeby yard's wagons reachable from either side (done: sidings
open at both ends); "a wye or a few turning loops could also suffice" for turning; and a turning
loop round Old Samson's home (Sedgeby Works) so the crane can leave the other way. The last is
not built: the line across the middle is worked north to south only and the flyover's leg bars
the way north on the yard's side, so it needs the user's word on what the loop should join.

The user chose (2026-12-26): "new line north. then the engine shed egress can be north or south
too". Built as `northRun` in `generators/thornfield-line.mjs`.

The user saw that line (over the fields to the east of Ashby Vale) and said it was "a much larger
loop than requested": it "should have added a north line parallel to the south line through the
centre", round the shed, then on north; with east and west exits at the north end ("use extra fly
overs if needed"), ways on to it from east and west at the southern end, and the yard's far end
(it "terminated behind a platform") joined to both lines. Their choices: flat crossings where
traffic is slow, flyovers only over the three main lines; the northbound crossing of the south
line north of the shunting yard; the crane, shed engines and some goods rounds use the north line.
**Why:** the lines through the middle are the heart of the world; a loop out over the fields was not.
**How to apply:** keep the two lines side by side through the centre; build the west exit and the
southern ways in on that plan (the north line beside the south line and the east exit are built).

Built since (2026-12-26): the way west (a level crossing of the south line north of the yard, then
a flyover to the up line) and two ways on to the north line at the south end, from the down line
on the level and from the up line by a flyover, both east of Thornfield's lake (the land west of
the station is shut in by the high line and the level way out).
