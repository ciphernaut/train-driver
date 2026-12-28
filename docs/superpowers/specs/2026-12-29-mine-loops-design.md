# The mine's maze with loops, and a way to turn in it (design, 2026-12-29)

Amends `2026-12-27-radium-mission-design.md` (the maze) and the roadmap's Plan 4 (the mine's track).

## Why

The user drove the test mine (2026-12-29) and wants the maze to be more of a puzzle: "a couple more
inner mine branch lines that loop the driver back to the start, driving into the mine itself again",
and either coupling at both ends or "a way of turning the consist around within the mine".

## Goals

- Some wrong roads do not end at buffers: they curve round and bring the train back to the main
  gallery near the entrance, facing in, so the player comes upon the first junction again and must
  work out that they have been here before.
- A train that has taken a wagon to the ore cavern drives out head first, its lamp leading.

Not goals: coupling at the front of an engine; a passing loop to run round a wagon; more than one
mouth; telling the player anything (clues are the points' lamps, the first cavern's light, the map
once the mine is lit).

Would make it a failure: a maze where a wrong choice costs minutes of backing in the dark; a loop
that can strand a train or foul itself.

## Approaches

1. **A turning loop only (chosen; the user: "your pick").** The ore cavern stands on a loop that
   leaves the main gallery and rejoins it facing out. Track alone; the wagon stays at the tail
   (Plan 2 is built as written); the loop is itself part of the puzzle.
2. Coupling at either end, with a passing loop. Proper shunting, but a train knows its engine only
   at the front today: the biggest rebuild, and two of Plan 2's tasks rewritten.
3. Both. The cost of 2 with little more play than 1.

## The design

- **The maze:** three or four junctions still, on narrow track at radius 36 m (a full loop is some
  72 m across; the hill is 480 m). Of the wrong roads, two are *round-again* loops rejoining the
  main gallery before the first junction, facing in; at least one stays a dead end at buffers.
- **The ore road** is a turning loop: in past the ore cavern (the wagon comes to rest on its mark
  there, pulled in at the tail), on round, and back into the main gallery facing out.
- **The test mine** (`scene-mine-test`) gets one round-again loop and the turning loop, so both are
  held by tests: the cave closed and out of every bore where galleries meet again, a train driven
  round each by script, and coming out of the turning loop facing out with its wagon behind.
- **One section** for the whole mine stays: one train in it at a time, so a loop cannot meet
  another train.

## Left to the builder, and what is not yet known

- Whether a train may come back on to track it has just left, the other way round (no line here
  has a turning loop or a wye yet): the plan begins with a probe in Node.
- Closing each loop exactly with narrow pieces (`generators/closing.mjs`).
- The roadmap's decision 14 ("every junction is trailing on the way out, so there is only one
  way") no longer holds: the Auto way out must choose a road.
- Whether the mine yard still needs its wye, now that a train turns inside.
- Where each loop lies in Thornfield's hill, the map of a lit maze with loops, and the views at a
  place where two galleries meet at a fine angle.

## Order

Plan 2 (wagons) is built now, unchanged. The loops are a short plan of their own on the test mine,
after it; Plan 4 then lays Thornfield's mine to this design.
