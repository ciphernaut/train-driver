# Engine shed overhaul (Thornfield)

2026-12-27. Status: awaiting the user's approval.

## Why

Many more engines are coming, and the shed is where spare ones stand and are seen. Today it
holds six, looks like a set of boxes, and a train with wagons that turns in to it meets a dead
end at the pit. The user wants it to hold many more, to look like a place engines are kept and
worked on, and to let a train with wagons run through.

In the user's words: engines sticking out of the shed are welcome (they are easier to see), but
it "looks a bit hackish if they dont have full depth that they could be worked on or stored
properly"; outside parking is welcome; the footprint may grow; only Thornfield's shed is
overhauled for now.

## Goals

1. **Capacity:** about 15 shed roads at Thornfield (from 6), one engine a road.
2. **Full depth:** every roofed road is covered for at least the longest engine the turntable
   takes (26.6 m), so an engine can stand wholly inside.
3. **Outside parking:** some roads of the fan are open to the sky.
4. **Pass-through:** an avoiding line from the road on shed to the road off shed, so a train with
   wagons runs round the turntable and out again.
5. **Looks:** a shed that reads as an engine shed by day and at night.

## Not goals

- The first world's shed (the default layout in `src/layout.js`) and the steelworks: unchanged in
  look, size and behaviour. Every baseline item of the first world still passes.
- Engines two deep on a road, a straight shed, a second turntable. (A second table and
  roundhouse is the way to grow past 15 later; nothing here should rule it out.)
- A longer turntable: still 96 studs (27.6 m), single engines only.
- The player driving on the table or the shed roads: still the shed's to move.
- New engines.

## Anti-goals

- An engine that cannot be got out because another stands in its way.
- A shed so enclosed the engines cannot be seen from the usual cameras.
- A train with wagons fouling the pit, the table or an engine on the table as it runs round.

## What is there now

`src/yard.js` (300 lines) works out and draws the whole shed from a layout's
`yard: { arrive, depart, stalls, spares }`. `arrive` and `depart` are two labelled `TTE` pieces;
the table stands where their lines cross (they must end 48 studs from that point). Roads are 112
studs, 15 degrees apart, fanned about `at.out`; the roof begins 16 m up each road, so about half
of each road is covered. Roads are not layout pieces, have no blocks or signals, and the shed
drives engines on them (`move`, `leave`, `settle` jobs). `addEngine` fills roads in the fixed
order `[1, 4, 2, 3, 0, 5]`. `src/main.js` stocks the shed (`spares: 'all'` fills every road but
one with roster engines no train has) and levels the ground to `YARD_CLEAR`.

At Thornfield (`generators/thornfield-line.mjs`, the two runs from `shedIn.branch` and
`shedOut.branch`) the two roads meet at the table at 90 degrees. Measured from the table's
middle: the south line passes 31 m behind; the north line 70 m ahead (within 15 degrees of the
fan's axis), 76 to 115 m at 30 to 60 degrees, and 74 m or more at 105 degrees; the points off
the south line are 51 m away at 120 degrees either side.

A train that is not the shed's own and takes the road on shed stops at the end of the `TTE`
piece ("end of the line").

## Approaches

- **A. A bigger roundhouse on one table (chosen by the user).** More roads round the same table,
  deeper roof, open roads at the ends of the fan. The shed's logic is kept: one engine a road,
  nothing blocked in. One table serves everything, so a full shed shuffles slowly; fine for
  watching.
- **B. A straight shed beside the table.** Most engines per metre, but engines are blocked in
  behind others and the shed needs shunting logic. A far bigger rewrite.
- **C. Two engines deep on each radial road.** Twice the capacity on the same fan, with the same
  blocked-in problem, and the rear engine hidden.

For the pass-through, a road straight across the table and out through the fan to the north line
was considered and dropped: it splits the fan, and it needs new points in the north line, whose
geometry is fitted. An avoiding curve touches only the two dead-end shed roads.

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
definition (`src/main.js` and the map use it through `yardPlace`). `addEngine` fills roads
middle outwards, roofed before open, for any count (for six roads it must give today's order,
so the first world's baseline does not move).

Thornfield asks for: `stalls: 15, open: 3, road: 130, roofFrom: 8, look: 'works'`. That is nine
roofed roads over the middle 135 degrees and three open roads at each end, the fan reaching
105 degrees either side of its axis. A road is 37.4 m: 8 m of apron, then 28 m under the roof,
then the back wall. The building reaches about 52 m from the table's middle.

### 2. Thornfield's line: the approach and the avoiding curve

Each approach road gains points and a longer straight to the table, and the table moves about
8.5 m further from the south line (it must end up 39 m or more from it, and the back wall 5.5 m
or more from the north line's centre line: about 10 m is expected). The table stands where the
two roads' lines cross, so more straight at the table end does not move it: the extra length
goes inside each road's curve (about 55 studs of straight after the `SW104` branch, before the
road has finished turning), which leaves the fitted trunk alone. Moving `shedIn` and `shedOut`
apart in the trunk is the other way, and is to be avoided.

- On the road on shed, facing points `SW144` with the toe 41.4 m or more from the table's
  middle; the straight way goes on to the `TTE` piece, the branch begins a curve of 144 studs
  radius (41.4 m) through 90 degrees, on the south line's side of the pit, to trailing points
  on the road off shed. The curve's nearest rail centre line is 17.1 m from the table's middle:
  about 1 m between a wagon's side and the pit's kerb. If a still shows that is too little, use
  a wider radius (an invented piece is allowed) and lengthen the roads to suit.
- The two runs stay dead-end spurs off `shedIn.branch` and `shedOut.branch`; nothing fitted in
  the generator is disturbed. The curve must close on itself (`tools/check-layout.mjs`).
- **Which way a train goes at the new facing points** (my call, for the user to check):
  - an engine the auto-driver is taking on shed: the straight, to the table (`toShed`, which
    `src/layout.js:244` already works out and would mark these points `straight`);
  - anything else the auto-driver has: the curve;
  - a train in the player's hand: the way the points lie, as everywhere. They lie for the curve
    (layout `lie`) and go back to it once a train is clear of them, so a player who does
    nothing runs round, and one who wants the pit's edge throws them ("to the turntable" /
    "round the shed and out" in `ways`). A train with wagons sent at the table still stops at
    the pit's edge, as now.

  This needs a small rule in `src/train.js`: today `_pick` (lines 510 to 529) sends an
  auto-driven train straight on at facing points with no stop beyond, whatever `lie` says, and
  a train claiming points leaves them as it set them (line 810). Points that go back to the way
  they lie are new: a layout names them (`sprung: ['label']`), and only these are.
- With the curve in, `shedIn` and `shedOut` no longer lead only to a dead end
  (`src/layout.js:229`), so an auto-driven train whose route the player has set that way now
  runs round the curve where it used to refuse the branch. That is wanted.
- The curve is ordinary signalled track like the roads it joins. A train running round must not
  be let on to the road off shed while an engine is leaving the table by it, or the other way
  about. By reading, the blocks cover it (an engine coming off the table asks for the first
  block ahead, `src/train.js:776`; each set of points is a block taken with the section beyond,
  `src/signals.js:83`). `tools/run-world.mjs` leaves the shed out, so this is shown by a script
  in the browser (`tools/page-eval.sh`, `game.run`, `game.clashes`): an engine called off shed
  while a train runs round, both orders. If the blocks do not cover it, the shed holds the
  engine on the table until the road off shed is clear.

### 3. The look (`look: 'works'`)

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
- **The approach:** a coal stage (a raised timber and brick platform with a coal heap) beside
  the road on shed and a water tower with a crane (a water column) beside the road off shed,
  each clear of every track by the usual 2.3 m, and of the avoiding curve.
- **Ground:** a cinder-coloured apron inside the building's footprint and round the pit, in
  place of grass.
- **Night:** the windows and the doorways glow, and the lamp standards light, by the same means
  stations use (`src/sky.js`, `docs/agents/daylight.md`).

### 4. Stocking

No rule change to which engines stand on shed: `spares: 'all'` gives one of each roster kind no
train has, if it fits the table. Today that is about five engines on 15 roads: the room is for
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
- `node generators/scene-thornfield.mjs` (or whichever script makes the pack) rebuilds it byte
  for byte; change the generator, never the pack by hand.
- Another agent has uncommitted work in the main checkout, in files this job rewrites
  (`generators/thornfield-line.mjs` and `packs/scene-thornfield/manifest.json`: a siding for
  Brass Halcyon). The line and pack changes start from the commit that lands that work; the
  `src/yard.js` and `src/train.js` parts may go ahead of it. All of it in a git worktree with
  its own server on another port.
- Docs in the same change: `docs/agents/track.md`, `docs/agents/known-gaps.md`, the header of
  `src/yard.js`, the `yard` comment in `src/layout.js`, and one summary entry in
  `src/changelog.js`.

## Checks that show it is done

- `npm run test:all`; `node tools/check-layout.mjs scene-thornfield`;
  `node tools/check-signals.mjs`.
- A test of the new options: six roads by default in today's order; 15 with 3 open at each end;
  no two roads closer than 15 degrees; no road within 22 degrees of an approach road.
- `node tools/run-world.mjs scene-thornfield 3000`: no clash, as before (it runs no shed).
- By script in the browser: 3,000 s with engines off shed and home, no clash; and an engine
  called off shed while a train runs round the curve, both orders.
- By script in the browser: a driven train with wagons takes the road on shed with the points
  as they lie, runs round the curve and out on to the south line, with no clash and nothing
  derailed; a light engine given back goes home over the table.
- Stills, looked at: the shed from above, from the ground by day, at night, a full shed, and a
  train with wagons on the avoiding curve beside the pit. Stills are stills: say what was not
  watched moving.

## Left to the builder

- Exact piece lists for the two approach runs, and the radius if 144 is too tight by the pit.
- Proportions, colours and detail of the buildings, within the list above.
- Whether the pit is truly sunk.
- Whether the work is delegated (the generator geometry is a fair job for Astra) or done here.
