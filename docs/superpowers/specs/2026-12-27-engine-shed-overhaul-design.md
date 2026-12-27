# Engine shed overhaul (Thornfield)

2026-12-27. Status: approved by the user, 2026-12-27; built on branch `shed`. (Second draft: the user chose a through road
straight over the turntable in place of the first draft's avoiding curve.)

## Why

Many more engines are coming, and the shed is where spare ones stand and are seen. Today it
holds six, looks like a set of boxes, and a train with wagons that turns in to it meets a dead
end at the pit. The user wants it to hold many more, to look like a place engines are kept and
worked on, and to let a train with wagons run through.

In the user's words: engines sticking out of the shed are welcome (they are easier to see), but
it "looks a bit hackish if they dont have full depth that they could be worked on or stored
properly"; outside parking is welcome; the footprint may grow; only Thornfield's shed is
overhauled for now. On the pass-through: "what if we made the approach and departure 180
degrees apart from each other? that way a train with wagons can attempt to get on but the
turntable will refuse to move until it is cleared again".

## Goals

1. **Capacity:** 11 shed roads at Thornfield (from 6), one engine a road.
2. **Full depth:** every roofed road is covered for at least the longest engine the turntable
   takes (26.6 m), so an engine can stand wholly inside.
3. **Outside parking:** some roads of the fan are open to the sky.
4. **Pass-through:** the road on shed and the road off shed are one straight line through the
   turntable. A train with wagons runs over the table and out; the table will not turn until
   the train is clear.
5. **Looks:** a shed that reads as an engine shed by day and at night.

## Not goals

- The first world's shed (the default layout in `src/layout.js`) and the steelworks: unchanged in
  look, size and behaviour. Every baseline item of the first world still passes.
- Engines two deep on a road, a straight shed, a second turntable. (A second table and
  roundhouse is the way to grow past 11 later; nothing here should rule it out.)
- A longer turntable: still 96 studs (27.6 m); only single engines that fit it are turned.
- The player driving an engine the shed is moving (on a shed road, or being turned).
- The auto-driver choosing the through road by itself for a train with wagons.
- New engines.

## Anti-goals

- An engine that cannot be got out because another stands in its way.
- A shed so enclosed the engines cannot be seen from the usual cameras.
- The table turning under a train, or a train let on to a table that is not lined up and held
  (other than by the player passing a signal at danger: see below).

## What is there now

`src/yard.js` (300 lines) works out and draws the whole shed from a layout's
`yard: { arrive, depart, stalls, spares }`. `arrive` and `depart` are two labelled `TTE` pieces;
the table stands where their lines cross (they must end 48 studs from that point, and may not
be parallel: `yardPlace` throws). Roads are 112 studs, 15 degrees apart, fanned about `at.out`;
the roof begins 16 m up each road, so about half of each road is covered. The table and roads
are not layout pieces, have no blocks or signals, and the shed drives engines on them (`move`,
`leave`, `settle` jobs). An engine coming home has the table swung to the road on shed and the
table's own segment pushed on to the end of its route (`yard.js`, the `away` and `joined`
part of `update`). `addEngine` fills roads in the fixed order `[1, 4, 2, 3, 0, 5]`.
`src/main.js` stocks the shed and levels the ground to `YARD_CLEAR`.

At Thornfield (`generators/thornfield-line.mjs`, the two runs from `shedIn.branch` and
`shedOut.branch`) the two roads meet at the table at 90 degrees. Measured from the table's
middle: the south line passes 31 m behind, its two sets of points about 40 m either way along
it; the north line is 70 m ahead (within 15 degrees of the fan's axis), 76 to 115 m at 30 to 60
degrees, and 74 m or more at 105 degrees.

A train that is not the shed's own and takes the road on shed stops at the end of the `TTE`
piece ("end of the line").

## Approaches

For capacity:

- **A. A bigger roundhouse on one table (chosen by the user).** More roads round the same table,
  deeper roof, open roads at the ends of the fan. The shed's logic is kept: one engine a road,
  nothing blocked in. One table serves everything, so a full shed shuffles slowly; fine for
  watching.
- **B. A straight shed beside the table.** Most engines per metre, but engines are blocked in
  behind others and the shed needs shunting logic. A far bigger rewrite.
- **C. Two engines deep on each radial road.** Twice the capacity on the same fan, with the same
  blocked-in problem, and the rear engine hidden.

For the pass-through:

- **A through road straight over the table (chosen by the user).** The two roads are one line,
  180 degrees apart at the table. No avoiding curve and no new rule for points; a train over
  the table is a better thing to watch, and a table set wrong is a natural accident. It costs
  roads (only the far side of the line can carry the fan: 11, where roads at 90 degrees gave
  15), the shed stops while a train crosses, and the table must be made part of the line while
  it is lined up.
- **An avoiding curve round the line side of the pit (the first draft).** Fifteen roads and a
  shed that keeps working while a train passes, but the table had to move, and points that
  spring back and a routing rule for them were needed.
- **A road across the table and out through the fan to the north line.** Dropped: it splits the
  fan and needs new points in the north line, whose geometry is fitted.

## Design

### 1. The layout's `yard` grows options

```
yard: { arrive, depart, spares,
        stalls: 6,        // roads in all (as now)
        open: 0,          // of them, how many at each end of the fan have no roof
        road: 112,        // length of a shed road, studs
        roofFrom: 16,     // metres up a road where the roof begins (the apron)
        look: 'plain' }   // 'plain' (as now) or 'works' (the new look)
```

Every default is today's value, so a layout that says nothing gets today's shed exactly. The
constants `STALL` and `ROOF_FROM` become these; `YARD_CLEAR` becomes a function of the
definition. For six roads `addEngine` must give today's order, so the first world's baseline
does not move.

**A through shed** is one whose two `TTE` pieces face each other on one line, 96 studs apart:
`yardPlace` takes that (today it throws), puts the table midway, and fans the roads on the side
away from the running line the roads come off (worked out from the roads; a layout may say
`side: 'left' | 'right'` of the road on shed if that is ever ambiguous). Nothing else in the
definition says "through": it follows from the geometry.

Thornfield asks for: `stalls: 11, open: 2, road: 130, roofFrom: 8, look: 'works'`. That is
seven roofed roads over the middle 105 degrees and two open roads at each end, the fan reaching
75 degrees either side of its axis, the end roads 15 degrees from the through road (the same
as between any two roads). A road is 37.4 m: 8 m of apron, then 28 m under the roof, then the
back wall. The building reaches about 52 m from the table's middle.

### 2. Thornfield's line: the through road

The two shed runs become one loop off the south line with the table in its middle: off
`shedIn`, away from the line and back parallel to it, straight to a `TTE` piece; the mirror
image to `shedOut`.

Measured when the plan was written (2026-12-27): the south line is straight for 432 studs
(124 m) between the curve before `shedIn` and the points `northOut`, and that is all the loop
may use without touching anything fitted. So:

- `shedIn` and `shedOut` go to the two ends of that straight, by moving straight pieces within
  the same run (`S16*6 SW104L:shedIn S16*14 SW104R@straight:shedOut S16*2` becomes
  `SW104L:shedIn S16*22 SW104R@straight:shedOut`): the run's length and its fitted closure are
  untouched.
- Known to fit: all R104, 45 degrees out and 45 back with about 24 studs of straight between,
  the last curve ending at the `TTE` piece. That puts the table's middle 22.3 m from the south
  line (it is 31 m now; the pit's kerb is then 7 m from the line's centre) and leaves about
  25 m between the back wall and the north line. There is no straight between the last curve
  and the table: an engine comes off the table straight on to the curve, and a train held at
  the disc stands on the curve (a long one with its tail still on the south line: the blocks
  hold what follows it; a known gap to write down).
- The table's middle may be no nearer the south line than 22 m, and the back wall no nearer the
  north line's centre line than 5.5 m. A tighter curve back (an invented piece is allowed in a
  yard) buys the table more distance from the line or a little straight; the builder's choice.
- 10 mph over the loop and the table, with a board at each end (a run marked `limit: 4.5`,
  metres a second, read by `curveLimit` and `speedBoards` in `src/limits.js` as `old` is).

### 3. How a train crosses, and when the table refuses

- **Resting place:** when the shed has nothing in hand, the table stands lined up with the
  through road.
- **Held for a train:** while lined up with nothing of the shed's on it, the table is part of
  the line: its segment joins the two `TTE` ends for routes and blocks. From the moment a train
  is given the road over it until the train's tail is off the table and clear of the pit by
  3 m, the table is held: the shed starts no move, and says so on any engine waiting
  ("waiting for the turntable: a train is crossing").
- **Not lined up:** a signal at the end of the road on shed (a ground disc, as for coming off
  shed) stands at danger whenever the table is turned away, has an engine on it, or is turning.
  A train on the road on shed makes the shed finish the move it has begun, start no other, and
  swing to the through road; then the disc clears. A driven train is braked at the disc as at
  any red signal, and the line under the desk says what it waits for.
- **Passing it at danger** (the existing Z, or the desk): the train goes on, and if the table
  is not lined up when its front reaches the pit, it is off the rails into the pit. (The user
  wants accidents; see `memory/accidents-wanted.md`.) The breakdown crane clears it as any
  wreck; the shed does nothing until it is cleared.
- **A train standing on the table** (the player stops there): the table stays held. That is the
  user's "refuse to move until it is cleared".
- **The shed's own engines** are as now: home by the road on shed and taken by the shed once
  the front is on the table; off shed by the road off shed. A light engine the player gives
  back goes home. A single engine in the player's hand that runs on to the table and stops is
  not taken by the shed (my call: the player may be passing through); giving it back is how it
  goes on shed.
- **The auto-driver** does not send a train with wagons this way by itself (the points off the
  south line stay as they are for it). A train the player has put on the road and then let go
  of is driven on over the table and out.
- **Both ways:** the through road is run one way only, from the road on shed to the road off
  shed, as the south line is.

### 4. The look (`look: 'works'`)

All drawn in `src/yard.js` from the same geometry as now (no asset pack, nothing third-party):

- **The pit:** reads as a well, not a painted disc: a sunk floor if the ground mesh allows a
  hole inside a clearing, otherwise a raised kerb wall, a ring rail and a dark shaded floor that
  give depth from the usual cameras. Builder's choice; say which in `known-gaps.md`.
- **The roundhouse:** an arched doorway to each roofed road (open, no doors: the engines must be
  seen), a brick pier between, tall round-headed windows in the back wall, a slate roof with a
  smoke vent over each road and soot stains below each vent, a raised clerestory or lantern
  along the ridge, gutter line and stone copings. Inside: an inspection pit between the rails of
  each roofed road and a dark floor.
- **The open roads:** an ash pit on one, a buffer stop at the end of each, lamp standards
  between them.
- **Beside the through road:** a coal stage (a raised timber and brick platform with a coal
  heap) on the way in and a water tower with a water column on the way out, on the side away
  from the south line, each clear of every track by the usual 2.3 m.
- **Ground:** a cinder-coloured apron inside the building's footprint and round the pit, in
  place of grass.
- **Night:** the windows and the doorways glow, and the lamp standards light, by the same means
  stations use (`src/sky.js`, `docs/agents/daylight.md`).

### 5. Stocking

No rule change to which engines stand on shed: `spares: 'all'` gives one of each roster kind no
train has, if it fits the table. Today that is about five engines on 11 roads: the room is for
the engines to come, and the shed is not padded with duplicates (my call).

- **Which roads they take** (my call): for more than six roads, roofed and open by turns from
  the middle outwards (two under the roof, then one outside), so a half-empty shed still shows
  engines in the open. Six roads keep today's order.
- **Where an engine stands on a roofed road** (my call): nose 2 m out of the doorway, the rest
  inside, and never nearer the pit's edge than 3 m. (`parkAt` today puts an engine's middle 2 m
  inside the door, which with an 8 m apron would leave a long engine's tail on the table.) On an
  open road: its middle at the middle of the road.
- The "full shed" still is made by a script that stands duplicates on the empty roads, for the
  picture only.

## Constraints

- `AGENTS.md` hard rules: original work, no third-party assets needed here.
- The first world's baseline (`PORT=8124 tools/baseline.sh check`) passes untouched.
- The Thornfield pack is rebuilt by its generator, byte for byte; never edited by hand.
- Other agents work in the main checkout (the Brass Halcyon siding in the Thornfield line
  landed while this was being designed): do all of it in a git worktree with its own server on
  another port, from the newest commit, and look for new commits to the Thornfield line before
  merging back.
- Docs in the same change: `docs/agents/track.md`, `docs/agents/known-gaps.md`, the header of
  `src/yard.js`, the `yard` comment in `src/layout.js`, and one summary entry in
  `src/changelog.js`.

## Checks that show it is done

- `npm run test:all`; `node tools/check-layout.mjs scene-thornfield`;
  `node tools/check-signals.mjs`.
- A test of the new options: six roads by default in today's order; 11 with 2 open at each end;
  no two roads closer than 15 degrees; two `TTE` pieces facing each other give a through shed
  with the fan on the far side from the line; roads that neither cross nor face still throw.
- `node tools/run-world.mjs scene-thornfield 3000`: no clash, as before (it runs no shed).
- By script in the browser (`tools/page-eval.sh`, `game.run`, `game.clashes`):
  - 3,000 s with engines off shed and home, no clash;
  - a driven train with wagons takes the road on shed with the table at rest: over the table
    and out on to the south line, nothing derailed, the table not moving while it is on;
  - the same with the shed in the middle of a move: the train is held at the disc, the move is
    finished, the table lines up, the train crosses;
  - the same train stopped on the table for a minute: no job starts;
  - the disc passed at danger with the table turned away: the train is off the rails at the pit;
  - an engine called off shed while a train is crossing: it waits, then goes.
- Stills, looked at: the shed from above, from the ground by day, at night, a full shed, and a
  train with wagons on the table. Stills are stills: say what was not watched moving.

## Left to the builder

- Exact piece lists for the loop and its curve back, within the limits above.
- How the table's segment is joined into routes and blocks while it is lined up.
- Proportions, colours and detail of the buildings, within the list above.
- Whether the pit is truly sunk.
- Whether the work is delegated (the generator geometry is a fair job for Astra) or done here.
