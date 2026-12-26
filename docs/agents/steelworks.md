# The steelworks
Moved from AGENTS.md on 2026-12-26. Read this before working on the steelworks world.

`scene-steelworks` ("Corvane Steelworks", `generators/scene-steelworks.mjs`; design in
`docs/superpowers/specs/2026-12-25-steelworks-world-design.md`) is a second world: a steelworks
and the district that feeds it, about 3 km by 2 km of line (and the slag line beyond it) on 4.2 km by 3.1 km of land.
It has seven plant packs (`plant-*`, placed by the `PLANT` table in the generator, which fails
if one stands within 12 m of a track or in the river) and, in the same table, five third-party
prop packs (`sideways`: a lattice crane on the quay, a gantry crane by the wharf, a coal barge and a sailing barge on the river (`afloat` in a prop's manifest: it rides on the water), and five pylons
of a second power line going west from the substation; `assets/CREDITS.md`). Both power lines carry wires (`wires` in the scene, drawn by `src/scene.js`; seen in two stills), eleven stop packs, five wagons of its
own, and small scenery in the scene's own model (`generators/steelworks-scenery.mjs`: town,
quay, works clutter, pylons, country, people; 42 props, about 1,250 copies; plain figures of a few boxes (townsfolk, pitmen, gangs of workmen at a brazier, a dray, a handcart: placed in the town's streets and beside the works' roads, and strewn thinly over the works' ground, where one may stand inside a building; seen in two stills, they do not move), six house chimneys that smoke (added to the manifest after `save`); a brick wall round the works' ground and the power station's (`fence` on a country in `terrain.countries`: `src/scene.js` sets a panel prop round the outline, with gaps at tracks, stops and water; seen in two stills, it steps down slopes panel by panel and has no gates); among them three covered conveyors made to measure from the compiled line (`conveyors`: coal from the bunker up to the coke ovens' coal tower, coke over the high line to a junction house, and a stock gallery along the foot of the furnaces' skip hoists; the generator fails if a leg stands within 5 m of a track or a gallery passes less than 6 m over one; seen in four stills, nothing moves on them)). Still to come: then more shunters, fire and dusk, raised track over
water, and electric locomotives (the user wants those last).

The main line and its outer line run clockwise round a six-sided loop whose sides are at odd
headings to each other and to the compass (the user asked for that: `memory/odd-angles.md`),
the high line cuts across it at a slant and the works stand at a skew. Such a line does not
close by counting pieces: `generators/closing.mjs` solves whole-stud lengths for a few chosen
straights (`gap`, `solve`, `straight`; `tests/closing.test.mjs`), and the generator's
comments say which. The running lines also sway (`sway`, `SWAY` in the generator: the invented
sweeping curves R1600 and R1616 of `src/pieces.js`, 459 m radius, ease the double line 10 to
15 m aside and back; one on the fast side, two on the east, one on the south, and a slighter one each on the yard and north sides; the west side, all loops and junctions, has none) and the river
wanders between its bridges (`wander`). "North", "south" and so on below are the sides' names. Everything else hangs off
the outside of the outer line: on the north side the mines branch (`minesIn`: a tunnel under a ridge of three humps, then the pits on a road each, so a train at one does not hold a train for the other: `oreMine` on the branch itself and `coalMine` on a road that leaves at `minesFork`, runs 78 m to the north of it and comes back at `minesJoin`; each train takes the road its own pit is on, and the points have levers like any others) and the points for the high line (`highIn`), which climbs beside
the outer line, crosses both running lines, runs south across the middle on arches, over the
south side and the works circuit, level over `coalBunker` and `oreBunkers` (raised stops),
and comes down to `highOut`; on the south side the works (`worksIn` down to a circuit run
anticlockwise through `slagRoad`, `castHouse` and `steelShop`, back up at `worksOut`; the
circuit is a wedge, its near side 11.25 degrees off its far side, and must keep three plain
blocks or its two trains wait for each other for ever: no section ends within 60 m of the high line),
`mills` and `wharf`; on the west side `craneRoad`, the exchange yard (`exchange`, set out as
Ashby yard) and `powerStage`. `town` and `halt` are loops inside the main line. The river
comes in from the east, crosses the east side (`eastBridge`) and the south side
(`southBridge`), and runs west below the works and past the wharf; the slag line's return crosses it twice more.

Services: `ore` (mine, bunkers), `coal` (pit, coke oven bunker, power station), `hot` (cast
house, melting shop), `slag` (cast house, then out by `circuitOut` after that call, round the outer line to `slagIn` on the west side and up the slag line to the tip `slagBank`, a raised stop on a bank of slag; then back by the slag line's own return: down, over the river (`slagSouth`), east along its far bank, over it again (`slagNorth`), under the high line between the bunkers and into the cast house road at `slagBack`, so it never comes back by the running lines: the `high` list sends it out, and the return is closed by `solve` like the rest), `steel` (mills, wharf, and a trip to the
exchange yard after every third call), `passenger`, and the crane. `ore`, `coal` and `steel`
are `outerServices`; `ore` and `coal` take `highIn` every time. The layout names its eight
trains. It names no `grow` places, so `?world=` leaves it as it is. `tests/steelworks.test.mjs`
runs all eight for 8,000 s. The numbers that set it out (`SIDES`, `TURNS`, `P`, `CL`, `circuit`, `leave`, `D`)
are explained at the top of the generator: change them there, never the manifest.


Branches that go on turning the way their points sent them leave and join by a running-on curve
(`RO144`, see `docs/agents/track.md`), not by a siding curve back to parallel first (the user,
2026-12-26): the works' way in and its end on the circuit, the way out, both ends of the mines
branch and of the slag line, the high line's end, and the coal road to Tallow Pit (running-on
curves into its R104 quarter turns). Their points stand further along their
lines so that what each branch leads to stands where it did (the cast house road within 0.05
studs), and their runs are closed by two straights cut to measure (`exact` in
`generators/closing.mjs`), so a cut straight (`SX`) may lie near the river: the generator and
`tests/steelworks.test.mjs` take it for plain straight track. Still by siding curves: the foot of the high line's bank (it does
run beside the outer line), the loops and the yard.
