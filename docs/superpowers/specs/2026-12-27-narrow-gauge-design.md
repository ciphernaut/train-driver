# Narrow gauge

2026-12-27. Status: awaiting the user's approval. First of three designs that together make the
first mission (the others: `2026-12-27-engine-cards-design.md`,
`2026-12-27-radium-mission-design.md`). This one is built first; the mission is laid on it.

## Why

The user wants narrow gauge as a lasting part of the game, in their words for "more explore
missions, more windy passages off limits to larger trains". The first use is the abandoned mine
of the Radium Queen mission. They also noted that the brick track the game's pieces follow
already has a narrow gauge, and that third-party makers sell dual-gauge pieces, so narrow track
stays printable like the rest (`memory/track-is-l-gauge.md`).

## Goals

1. Track may be standard gauge, narrow gauge, or both at once.
2. Where both gauges share a road it is **four-rail**: the narrow pair lies inside the standard
   pair on the same centre line (the user's choice).
3. A vehicle runs only where there are rails of the gauge its wheels are set to. Narrow passages
   are closed to ordinary trains by the rails themselves, with no other rule.
4. A few vehicles can change gauge, at a gauge changer, with wheels seen to slide.
5. Brass Halcyon is rebuilt as a four-wheeler that changes gauge.
6. Nothing changes for any existing world: every baseline item still passes.

## Not goals

- Three-rail track (one rail shared). Rejected: the narrow train runs off-centre.
- Narrow track in any existing world. This design adds the means; the mission design adds the
  first narrow track, in Thornfield.
- Narrow-gauge signalling. Narrow track is unsignalled, one section, as disused track (`old`) is.
- Any narrow-only engine or wagon. Those are the mission's (the air engine, the flask wagon).
- An export for printing.

## Anti-goals

- A second centre line, or any sideways offset between the gauges. Platforms, loading spots,
  points and clearances must need no allowance for gauge.
- A change in how any standard-gauge layout compiles, is drawn or is driven.

## The facts used

- Standard gauge is 5 studs, 1.435 m (`GAUGE` in `src/world.js`, `GAUGE_STUDS` in
  `src/pieces.js`). One stud is 0.287 m in the game.
- Narrow gauge is **3 studs, 0.861 m** (l-gauge.org, Track Geometry, read 2026-12-27: "3
  studs/24 mm"; whether centre to centre is not said there, and we take it so, as for standard).
- Trixbrix lists narrow points, a wye, a crossover and a crossing, and dual-gauge turnouts and a
  crossing, all marked R36 (its category page, read 2026-12-27: names only, no dimensions, and
  not whether dual gauge there is three-rail or four). R36 is 10.3 m in the game.
- Today the gauge is one constant. Rails (`src/world.js`), the turntable deck (`src/table.js`),
  placeholder wheels (`src/train.js`) and the pack contract (`gaugeM: 1.435`,
  `generators/INSTRUCTIONS.md`) all assume it.

## Approaches

1. **Two separate tracks meeting end to end at a changer.** No track carries both gauges. Least
   work, but two kinds of train can never share a siding.
2. **Four rails, narrow inside standard, one centre line.** A stretch of track says which gauges
   it carries; every vehicle keeps the same centre line. More to draw and check.
3. **Three rails, one shared.** The usual real look; the narrow train runs 1 stud off-centre, and
   every platform, loading spot and set of points must allow for it. Most work.

Chosen: **2** (the user, 2026-12-27: "four rails"). It gives a shared exchange siding, which the
mission needs, and keeps one centre line, which keeps the engine simple.

## Design

### Track

- A layout run says its gauge: standard (the default, when nothing is said), narrow, or both.
  Every segment the run compiles to carries that. A layout that says nothing about gauge
  compiles exactly as now.
- **Piece geometry does not depend on gauge.** Both gauges share the centre line, so any existing
  piece may be laid at any gauge. Narrow gauge adds tight pieces of its own (below), which may be
  used only in a run that carries no standard gauge; the layout check fails otherwise.
- Narrow pieces, in studs in `src/pieces.js`, named so they cannot be mistaken for standard ones:
  straights of 16, 8 and 4 studs; curves and points of radius 36 (the Trixbrix size; its angle
  and lengths were not found and are the builder's to look up on the product pages or, failing
  that, to invent, as the project allows). The builder may add wider narrow curves where a
  layout needs them.
- Points may have legs of different gauges (a narrow road leaving a four-rail road). Each leg is
  drawn with the rails it carries.
- Drawing: narrow-only track has two rails 0.861 m apart on shorter sleepers; four-rail track has
  all four on standard sleepers. In both looks (the real one and the brick one, key K). The
  crossing of rails inside mixed points may be drawn simply; it must not look broken from the
  usual camera distances.
- Where a gauge's rails end and the other's go on, a buffer stop stands on the rails that end.
- The map draws narrow-only line thinner than standard.
- A tunnel bore follows the gauges through it: a narrow-only bore is 4.5 m wide at rail level and
  high enough for the rebuilt Halcyon with 0.5 m to spare (today's single bore is 6.4 m wide and
  6.5 m to the crown).

### Vehicles

- A vehicle's pack says the gauge or gauges it can run on. All existing packs say standard only
  (their `gaugeM: 1.435`), and stay as they are.
- A vehicle is always set to one gauge. A gauge-changing vehicle changes only at a changer.
- A train may run on to a stretch of track only if it has rails for every vehicle as each is set.
  Otherwise that track is, for that train, not there: the auto-driver never takes such a leg at
  points, and a driven train is brought to a stand as at buffers.
- Vehicles couple only on the same track, as now. On four-rail track a vehicle set to narrow and
  one set to standard may be coupled: they share a centre line. Such a train may go only where
  both gauges go, or over a changer that brings them to one gauge.
- The pack contract (`generators/INSTRUCTIONS.md`, a new schema version) says how a gauge-changing
  vehicle's wheels are built so each wheel can slide along its axle. The engine and the
  instructions change together.

### The gauge changer

- A changer is a short strip of track (16 studs, 4.6 m) laid where a road's gauge changes: one
  end is its standard side and the other its narrow side. It is drawn so it reads as a machine:
  converging guide rails and a check rail.
- A gauge-changing vehicle that rolls over it towards the narrow side leaves set to narrow, and
  towards the standard side set to standard. Its wheels slide as it crosses, each axle as it
  passes.
- It must be taken slowly: at or under 10 km/h. Faster than 15 km/h the vehicle comes off the
  rails there (an ordinary small derailment). Between the two, it passes. (My call: the project
  wants risk, `memory/accidents-wanted.md`, and a slow crossing is good to watch.)
- A vehicle that cannot change gauge passes over a changer untouched if rails of its gauge go on
  beyond it, and otherwise meets the end of its rails.
- The speed rule is for a vehicle that is changing gauge, and for no other: a train with none
  crosses at whatever speed the track allows. The auto-driver takes a train that has one over
  at 8 km/h. A vehicle that comes off there takes its train off as any derailment does now.
  (My call.)

### Off the rails on narrow track

The breakdown crane is standard gauge, so narrow-only track is not there for it, and it is never
sent for a train that lies where it cannot reach. Such a train is put back by the player, as any
train can be now. (My call. The auto-driver does not derail, and nothing else runs there.)

### Brass Halcyon rebuilt

- Four wheels on two axles (it has six on three now), keeping its four sprung guide wheels, which
  move in and out with the running wheels at a changer (so the pack contract covers a sliding
  part that is not a wheelset: my call). Its body stays as it is (7.5 m long, 2.9 m wide, 4.5 m high).
- It changes gauge, from the day it is found. (My call: the user asked for it to be capable; no
  quest to fit it was described.)
- It must run a narrow curve of radius 36 at a walking pace without its body fouling a 4.5 m
  bore; on such a curve its ends swing out about 0.6 m.
- Rebuilt by Astra from `generators/train-loco-gyro.mjs`; nothing is hand-edited. Its roster
  line (`wheels`) and any baseline picture it is in are brought up to date in the same change.

### Seeing it and checking it

- A small test line proves it before the mission is built: a standard road, a four-rail road, a
  changer, a narrow road with a radius-36 curve and narrow points, and a buffer where each gauge
  ends. It must be possible to take stills of it, and it must not appear in the player's list of
  worlds.
- `tools/check-layout.mjs` fails on: a narrow-only piece in a run that carries standard gauge; a
  gauge's rails ending with neither a buffer nor a changer; a changer whose two sides do not
  match the track on each side.
- Tests (Node): a layout with no gauge compiles byte for byte as before; a standard train is
  refused a narrow leg; a gauge-changing vehicle is set to narrow after the strip one way and
  standard after it the other; too fast over the strip derails; a mixed-gauge train on four-rail
  track couples and is held to track with both gauges.
- Stills, looked at: narrow track, four-rail track, mixed points, a changer and a buffer, in both
  track looks; Halcyon on each gauge and half way over the changer.
- `PORT=8124 tools/baseline.sh check` passes at the end.

## Left to the builder

- How a run's gauge is written in the layout format, and how segments, the route finder and the
  train hold it.
- The exact narrow pieces beyond those named, and the shape of mixed points.
- How wheels are named and moved in a gauge-changing pack.
- Whether the turntable (`src/table.js`) need know about gauge at all (no narrow turntable is
  asked for).
- The form of the test line.

## Open risks

- The Trixbrix dimensions may not be published; inventing radius-36 pieces is allowed but they
  should still join the standard grid.
- Halcyon is big for narrow track. If stills show it clumsy in a 4.5 m bore, the remedy is a
  wider bore or a smaller explorer, and neither changes this design (the user raised a smaller
  explorer on 2026-12-27 and left it open). Built 2026-12-28: it clears the 4.5 m bore on a radius-36
  curve without widening it, but by only about 5 cm under the crown (5.05 m is measured from the track
  datum, 0.35 m under the rail top, not from the rail).
