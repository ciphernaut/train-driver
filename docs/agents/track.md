# Track
Moved from AGENTS.md on 2026-12-26. Read this before working on track, layouts, signals, yards, turntables and the worlds' lines.

The line is laid out from L-gauge track pieces (see `memory/track-is-l-gauge.md`). Piece geometry
lives in `src/pieces.js` in studs, apart from how it is drawn, because the pieces may later be
exported for 3D printing: keep it exact and keep three.js out of that file. A layout
(`src/layout.js`) is a list of pieces; ends that meet are joined automatically. The game scales
1 stud to 0.287 m so the 5-stud gauge is standard gauge. The main line is level and so is the ground under every
track; a run can climb above it (`S16*70^26`: up to 26 studs over 70 pieces), and raised track
is carried on a brick viaduct that the engine works out by itself (`src/viaduct.js`: wall,
arches, and an iron girder span where a pier would stand on another track). Gradients pull on a
train (`_slope` in `src/train.js`). A scene can stand hills on the line (`terrain.hills`): the track stays level,
the ground is dug into a cutting through the hill (`makeGround` in `src/world.js`), and where
the hill is more than 9 m over the rails the cutting is roofed as a tunnel (`src/tunnel.js`);
tracks abreast share a bore (two or three: all are judged at the point half way between the outermost, so they go in side by side; three under a hillside at a slant once went in metres apart, the wall over one mouth across the others). The land's own mesh, a corner every 10 m, lies flat just under the floor in every cutting through a hill and under every tunnel's roof, and `src/tunnel.js` lays the true ground over it finely (the skin: 2.5 m squares, the cutting's sides and the hillside over a tunnel, lapping 20 m on to the hill: `LID_LAP`); a portal's wall stands as high as the hillside across its mouth. Seen in stills at all four of the third world's mouths, the first world's and one of the steelworks'; a field's colours stop at the skin, which is plain grass. A hill is pressed flat in the level ground kept round a stop (a stop's `clearM`, 70 m by default, and 60 m more of fade), and a tunnel is judged by the hill as the land has it: stand a hill clear of every stop (the steelworks' mines tunnel once stood in a meadow, its hill flattened by Corvane Town's station 150 m off). A bore is 6.4 m wide with its crown 6.5 m over the track datum (`boreFor` in `src/tunnel.js`);
a narrow-only stretch is bored smaller, 4.5 m wide, the walls springing at 3.4 m and the crown at 5.4 m,
portals and all, though the cutting the ground digs is the same (`CUT_FLOOR`). The datum is 0.35 m
under the rail top. The crown is 0.35 m higher than first planned (5.05 m, which left Brass Halcyon,
4.54 m over the rails, only 5 cm): 0.5 m over its roof at the middle of the arch. Its topmost fittings,
off the middle, have some 0.35 m, radius-36 curve included; `tests/gauge.test.mjs` asks for 0.25 m,
measured from its model (its bounding box would not fit, but the box's corners are empty air). No signal stands within 30 m of a tunnel. While the followed
engine is in a tunnel the views keep following from above the hill (the user's choice), except the cab, and the
front and wheels views, which stand in the bore ahead of it. The default
scene has one hill, 26 m high, just beyond Ashby yard: about 235 m of tunnel on both running lines. Points and signals are always on the level; a stop may also stand on raised track where it is level (`railHeightM` on the stop; the viaduct leaves a gap `lengthM` long and the stop's own model, or a plain trestle stand-in, carries the rails: `src/viaduct.js`, `src/stops.js`).

A hill may also be a mine, its track one hollow of galleries and caverns: see "Mines" below.

Record where a piece's numbers come from in a comment beside it, and mark invented pieces
`invented: true`. Do not guess a commercial piece's dimensions: look them up.

**Gauge.** A run may say `gauge: 'narrow'` or `'both'` (four rails: 3-stud narrow inside 5-stud
standard, one centre line), and `legGauge` sets one leg of labelled points apart. The compiler
sets `seg.gauge` on those segments only, so a layout that says nothing compiles as before;
`src/gauge.js` answers what a segment carries. `CH16` is the gauge changer (`seg.changer`; end 0
its standard side, end 1 its narrow side). `NR36` and `NSW36` are narrow-only. A fault (a string
in `net.faults`, saying what and where in studs as laid) is a narrow-only piece in track that
carries standard, or a changer without the right gauge on a side. `tools/check-layout.mjs` prints
each as a `FAULT:` line and fails on any; it takes a scene pack id, or the path of a `.mjs` module
that exports `layout`.

How it is drawn (`buildTrackMesh` in `src/world.js`, in both looks): a pair of rails for each gauge a
segment carries, on standard sleepers wherever standard is carried and on shorter ones (1.7 m; 6
studs in brick) on narrow-only track. The bed is 5.5 m wide,
and 3.6 m under narrow-only track, to go through its own tunnels. Where one gauge's rails end
and the other's go on (`railEnds` in `src/gauge.js`) a low red chock stands on each of the two, 0.14 m
above the rail, for the other gauge's vehicles to pass over; not where a changer joins. Buffers have
their posts on the widest gauge there. At points, each leg has the rails it carries; only a gauge that
goes both ways has blades and check rails, one that goes a single way runs through unbroken, and rails
of different gauges just cross. `NSW36` is so short that the track beyond its branch is drawn with it
until there is room for a sleeper under each way. A changer has both pairs right through, a dark guide each side running
0.03 m inside the wheels as they slide (straight, over the narrow rail on the way), and a dark check rail outside each, standing proud.
`buildSignals` in `src/signals.js` stands a speed board at each end of it (`changerBoards` in
`src/limits.js`: 10 km/h, a 5 on the board) whatever the signal style; it limits no train. The map
draws narrow-only track at 0.6 of a running line's width. Narrow-only track is unsignalled and one section: each stretch of it that hangs together (through its own points, both their roads with them, and over its own crossings) is one plain block with no signal, however long, so a second train is held before it while another has it
(`buildBlocks`), and four-rail track and the changer are signalled as standard track is. A narrow way
through points that standard gauge uses too has no block of its own, but a train on it, or about to
take it, must have the points' (`blockFor` in `src/gauge.js`), or it would stand foul of the other way.
A vehicle that changes gauge is set standard wherever it is placed on four-rail track, so a layout must put a changer between the place such an engine stands (a `find`, a `trains` entry) and any narrow-only track.
The line to see it all on is
`generators/narrow-test-line.mjs`, made a scene pack by `generators/scene-narrow-test.mjs`:
`?scene=scene-narrow-test`, in no list of worlds. Its one hill puts the radius-36 curve in a tunnel some 40 m long.

A vehicle can be set to the gauges its manifest's `train.gaugesM` lists (none: standard only), and
is set to one of them (`userData.can`, `userData.gauge`). `Train.place` sets each vehicle for the
track that vehicle stands on, and throws a `NoRails` if one has no rails under some part of it: the
game reports that and leaves the train out.
Track without rails for every vehicle, as each will be set on arriving there, is not there for that
train (`_onward` in `src/train.js`): its route ends as at buffers. At points the auto-driver takes the
other leg, whatever the lever says. A route worked out while the train is in the player's hand obeys
the lever: thrown to a leg it has no rails for, the way ends short of the points. A route the
auto-driver had already planned is kept when the player takes over, lever or no. A train is also
brought to a stand, as at buffers, before any vehicle of it leaves rails of the gauge it will be set
to there (`_railsLeft`), whatever it was stood or coupled on.

A vehicle that can be both gauges takes the gauge of the side it is going to as its middle passes the
middle of a changer, either way (`Train._change`); `userData.slide` says how far across, 0 standard to
1 narrow. Its wheels and `gaugeParts` (pack schema 1.5.0: `generators/INSTRUCTIONS.md`, "Wheels that change
gauge") are moved in by each one's own place along the strip (`userData.sliders`, `Train._slideOf`), so the leading
axle goes first. Over 15 km/h with any part of such a vehicle on the strip the train comes off, the small
kind (`CHANGER_MAX`); the auto-driver takes a train that has one over at 8 km/h (`CHANGER_AUTO`). A
vehicle that cannot change crosses as if it were plain track. A train put back on the rails has each
vehicle set to a gauge there are rails for under its middle. The breakdown crane is standard gauge:
it is sent for no train with any part on narrow-only track (`Train.inCranesReach`). The player puts
such a train back with I, whatever it is, and its note says so; left alone, its crew right it after
ten minutes, as any train the crane never comes to.

Trains follow the points. Points left on "auto" are set by the approaching train for a stop it
serves; the player can override them (P, or the Points button), or click the lever beside any
set of points (`src/levers.js`; a bigger toy lever in the brick look). A lever in a mine is thrown only
with the camera in that mine (`leverReach` in `src/mine.js`); P is not held back. A lever thrown under a
moving train derails it; under a standing train it is locked.

Trains run the way a line is laid, so traffic the other way has a line of its own, laid the other
way round (a run with `at: [x, y, degrees]` in studs joins no other; `tests/routes.test.mjs`). A
train may also be put on facing against its line (`facing: -1` on a layout's train): it runs and
calls like any other, and two that meet head-on both wait at red, for ever, so only a line nothing
else runs on by itself may be worked both ways. That is the middle line of
`tests/fixtures/three-lines.mjs`: `fast` points lead on to it from the line each way, `rejoin`
points lead off it again each way, and the far end of each way in is `trail` (a train that meets
those toe first keeps straight on: the branch leads on to another line against its traffic). A
train left there by the player takes the next `rejoin` points that face it; one driven flat out takes the
`fast` points on to it from either side and keeps it until the regulator drops below half. A layout's train may also wait to be taken out
(`waits: true`: it stands until the player takes the regulator, calls nowhere while driven, and
left to the auto-driver goes home to the stop that serves its service, a `park` stop on a siding
to buffers, and waits again facing the way it came in; `tests/fixtures/park-line.mjs`). No world uses any of this yet;
a third world is being built on it (the user's design, 2026-12-26: a loop of twelve sides at odd
headings, a line each way with the fast middle line between, works and the crane's home on a line
across the middle, Thornfield again with the Copper Kestrel waiting in its park to be found and
driven, wyes and turntables the player works). Its line so far is `generators/thornfield-line.mjs`
(pure; `tests/thornfield.test.mjs`). `generators/scene-thornfield.mjs` makes the pack
`scene-thornfield`, "Thornfield Main Line", third on the panel's list: it hands its line, land
and name to `generators/scene-ashby-vale.mjs` (`globalThis.SCENE_WORLD`, explained at the top of
that file), which sets the first world's countryside and all of Thornfield out from the labels
`thornfield`, `ashby` and `millbrook` on whatever line has them; so the village is the first
world's own, piece for piece, and the high line's leg stands 400 studs past the `thornfield`
label as it does there (nothing from `lowOut` on is the solver's). The scatter is to the square
kilometre (`scale`), four hedges give way where the level way out passes, and Ashby Vale's own
pack still comes out byte for byte. The line is: the twelve sides (`SIDES`: name, pieces, the
corner after it), three lines abreast (down innermost and clockwise, middle, up outermost and
laid the other way, each side written clockwise and turned end for end by `back`), sways of all
three, eleven turns on to the middle line and eleven off (`X`), Ashby Vale on a loop each way and
Thornfield, where the up line steps a spacing further out past the train shed (`EASE600`). A branch
that goes on turning the way its points sent it leaves by a running-on curve (`RO144`: points, 3.31
degrees more of the same radius, then plain curves), not by a siding curve back to parallel and
a curve away (the user, 2026-12-26: "just curve out"); the siding curve (`RS144`) is for a
track that does run beside the line: a loop, a crossover, a yard road. Such a branch ends at no
whole number of studs, so its run is closed by two straights cut to measure (`exact`). Where a
branch turns less than its points would (11.25 degrees: the level way out `lowOut`, the
flyover's end `flyJoin`, the south flyover's `southMerge`) the points are the long `SW600` and
its running-on curve `RO600`, with one 32-stud straight (`SX3200`) beyond the heel on each
leg: `fouling` in `tools/scene-layout.mjs` takes pieces within six joints as one junction,
and shorter pieces there count as fouling. West of Ashby Vale four lines run through (the user,
2026-12-26): the north line runs on as the platform road, with two crossovers one after the
other to the down line (`northCross`/`northJoin`, which everything but a passenger train takes
by `high` entries, then `ashbyIn`/`ashbyMeet`); not a scissors, which would need a diamond. A line across
the middle, laid and worked north to south (`trunkRun`): in from the down line on the level
(`chordIn`) and from the up line over a flyover (`flyIn`, `flyRun`, joining at `flyJoin`),
past Sedgeby yard (`shunt`, set out as Ashby yard), Sedgeby Goods, Sedgeby Works on a dogleg (the
crane's home, a loop on the left) and the engine shed in a loop of its own (`yard`), all on its left, and at
`lowOut` either out on the level to the down line west of Thornfield (`lowRun`, `lowJoin`) or
up the high line, through Thornfield's village as in the first world but the other way round,
over all three lines and down into the up line (`highJoin`). A north line (the user, 2026-12-26: "a north line parallel to the
south line through the centre"; `northRun`, fitted by `fitNorth`, its straights cut to measure with
`SX` pieces): beyond the shed's roads a single line leaves the south line (the line across the
middle) on the left (`northOut`), turns back round the east of the shed and runs north beside the
south line, 48 m east of it past the works (clear of the works' building) and 33 m past the depot and the yard, which lies between
the two (`EAST`), then due north beside the foot of the flyover and round into the down line just
west of Ashby Vale (`northJoin`: its trains go on east). The crane takes it when that is the shorter
way to a wreck, an engine off shed leaves north and south by turns (`high`: `northOut` for `light`
every 2, counted by trips off shed) and comes home by the chord or the flyover, and a goods train
goes north one round in three (`every: 5` of its calls), right round the down line and in by the
chord, missing Millbrook that round. A train under the player's hand that calls nowhere is a light
engine too, and is sent the same way where the points are left on auto. The yard's south end is
joined to both lines: its headshunt runs out into the south line (`yardSouth` branch,
`yardRejoin`) and on round to the north line, where a northbound train under the player's hand can
turn in (`northIn`, set by its lever or P; `trail`, so nothing running by itself does, and
`yardFan` likewise). Run headless (8,000 s, no clash, twelve calls at Millbrook to twenty at
Sedgeby Goods) and in the browser by script (an engine off the north line into the yard's south
end, on to a cut of wagons from that side, coupled, and backed out with them into the south line;
three trips off shed, all home; a train put off and back on in 310 s; no clash); seen on the map and
in two stills. A way west off it at the north end (`westRun`): it leaves on the left north of the
yard (`westOut`), crosses the south line on the level at 45 degrees between the yard and the foot
of the flyover, runs up the west side of the chord, climbs a bank, goes over all three lines west of
the chord 7.5 m up, turns left and comes down a bank outside the up line along the `fast` side, and
jogs in to join it short of the sway (`westJoin`). Engines off shed that go north and goods trains
that do go west and east by turns (`high`: `westOut` every 4 for `light`, every 10 for `freight`);
a goods train that went west goes round the up line to Millbrook. A level crossing is a layout's
`crossings: [[label, label]]` (a plain piece on each line near where they cross): what stands
within 4 m of the other line is one block, taken like points with the section beyond, with a signal
at each way in; the rails just cross (no crossing piece is drawn) and the fouling check lets the
pair be. Run headless (8,000 s, no clash, a goods train west) and in the browser by script (three
trips off shed, home; the crane out and back); the crossing and the bank seen in two stills, the
flyover on the map only; nobody has watched a train held at the crossing. Two ways on to the north
line at its south end (`southRun`, `southFlyRun`): from the down line on the `bend` side east of
Thornfield (`southIn`), north-west on the level round the north-east of the lake to the north line
east of the shed (`southJoin`); and from the up line a little west of that (`southFly`), up a bank
outside it, over all three lines at the corner beyond, and down a long bank into the level way
(`southMerge`). Nothing running by itself takes either except the crane on its way to a wreck (an
engine off shed would go round and round: its turns are counted by trips, not by where it is), so
they are the player's: set `southIn` or `southFly` by its lever. Under test (an engine sent each
way with the points set, to the north line and on) and seen on the map and in three stills. Millbrook Goods is on a road of
its own 83 m outside the up line. Goods trains go round by the line across the middle, the high
line, the up line and the flyover. Each of the three is closed by `solve` (`closed`;
`LINE_DRAFT=low` prints where the fork and joins are when one will not close). The Copper Kestrel waits on a siding
off the down line east of Thornfield station (`parkIn`, the stop `Thornfield Park`), facing
out: driven off forwards it runs 20 m against the down line and is let on to the middle line at
`fJoin` (`escape` in the layout: the `trail` points on the down and up lines; a train under the
player's hand that meets one toe first takes the branch); left to the auto-driver it goes home
by the up line, the flyover, the level way out and round the down line, and stands head first
in its siding. The layout says `lines: 'each-way'`: the crane and engines off shed do not keep
to an outer line (there is none) and come home by `high` entries. Run headless (seven trains,
8,000 s, no clash, five trips to the yard; the park engine taken out and left) and in the
browser by script (3,000 s, two engines off shed and back, no clash; trains derailed on the down
line, the up line and the line across the middle, the crane out to each in 340 to 620 s and home
again). Seen on the map and in seven stills (the Kestrel on its siding, Ashby Vale's two loops
with the flyover behind, Thornfield from the east with the high line, its market place, a train
in the country; 2,500 s in the browser with the scenery, no clash). Nobody has driven anything
there. Its siding ends on a turntable the player works (`TT96`, `src/table.js`: J or
the Turn button when the whole of a train under the player's hand stands on one and is at rest;
it rides round about the table's middle in 14 s and stands the other way on the same track; a
waiting engine left at its own buffers counts as home): turned by script headless and in the
browser, seen at rest in one still, never watched turning. Thornfield's station there is a pack of its own
(`stop-thornfield-station`, made by `generators/stop-thornfield-station.mjs` from the first
world's station generator through `globalThis.STATION`: the train shed spans all three lines and
is 112 m long, with an island platform between the middle and up lines and a footbridge to it;
the up line's stop is `bare`), and the Kestrel's siding ends 65 m from the lake in a park laid
out on the side away from the running lines (`PARK` in `generators/scene-thornfield.mjs`: limes,
lamps, benches, rose beds, a bandstand, people). Both seen in stills (the station from one end,
the footbridge not seen close; the park from above and from its lawn). Still to come: wyes (on a line worked
one way a wye turns nothing: one needs the lines drawn apart round it), a table with more than
one road, scenery of its own (the yard, Sedgeby Goods, the works and the shed stand in open
fields; nothing but the first world's village, farm, lake and two woods is placed by hand).
Its land (`RIVERS`, `TARN`, `HILLS` in `generators/scene-thornfield.mjs`, which fails if a river
meets itself or the other, passes under points, a yard or raised track, or a hill stands over a
stop, points or raised track): a river in from the east under the three lines, across the country
inside the loop, under the level way in from the down line and into Thornfield's lake; a brook in
from the west under the three lines to a tarn; nine hills, the three lines in a tunnel under two
of them (north-east and south-west sides), three more woods. Seen on the map and in stills (two
of the three bridges, one tunnel mouth and its hill; 1,500 s in the browser, no clash); the
brook's bridge not looked at. (Tunnels and cuttings: see the paragraph on hills above.) Walking country (the user, 2026-12-26: trails between the
points of interest, inns, stone footbridges; `TRAILS`, `INNS`, `POSTS` in the scene generator,
which fails if a path meets raised track, points, a yard or a railway under a hill): three
footpaths, about 6 km (the Lakes Way from Ashby Vale station to Thornfield station, the Tarn
Path from the edge of Thornfield to a view over Sedgeby yard, the Crossways between them), two
stone footbridges over the river, eight foot crossings, five inns of two kinds and six
fingerposts (`generators/thornfield-scenery.mjs`: props added to the first world's library
through `build`, with room made by `sceneBudget` in `generators/pack.mjs`), all listed on the
map. A Walking view (last in the camera list, only where there are paths: `_walk` in
`src/cameras.js`) strolls a path at 1.4 m/s, brisker with the forward key, the other way after
the back key, on to a joining path at its end. `?at=@<east>_<north>,...` stands the camera at
plan coordinates. Seen in stills (the map, one inn, a footbridge from the path and from the
water, a foot crossing, one frame of the Walking view) and walked by script (the camera moved
along a path and from the end of one on to another); nobody has walked it by hand, a walker
does not wait for trains at a crossing (2026-12-26, after the user found a path through the park's turntable and through hedges: the Lakes Way now goes through the park, over the siding and beside the pit, the generator fails if a path comes within 14 m of a turntable or buffers, and scenery gives way to paths: `onWay`, `acrossWay` in `src/scene.js`; seen from above in two stills), the inns' windows light at dark but that was not looked
at, nobody is seen on the paths, and a path over a field is one plain colour.

Several trains run at once under block working (`src/signals.js`). Each set of points is a block,
plain line is cut into sections of about 450 m, and a train must claim a block before entering
it; points are claimed together with the section beyond, so a train never stops across them.
A train claims no further than its next station call. No plain section ends, so no signal
stands, within half a stop's length plus 20 m of it (stations may roof the track). Signals show red, yellow or green, and
stand on a gantry where two roads run side by side. Each line is signalled for the way it is
laid (a run with `at` is followed from its first piece; the branch of `trail` points met toe
first is no route), and track a route comes on to against that (the middle line of three:
`seg.both`) has signals facing each way. No signal stands between two sets of points less than
60 m apart (a crossover's two, or two crossovers close together: the plain line between goes
with the points ahead as one block), and a signal within 45 m along the line of a neighbouring
track's is drawn back abreast of it, on one gantry (`back`: trains stop that much sooner). A
signal before facing points is a junction signal: an arm of five white lamps for each way off
before the next section (slanting towards the branch; a second to the same side lies level),
lit when the signal is clear and the points lie that way; a plain signal has none
(`tests/signals.test.mjs`; seen in one still, unlit). N or the Train button changes which train
the cameras follow.

The default line has a high line for goods trains (layout key `high`): it leaves the outer line
before Thornfield, climbs a 320 m bank, crosses over both running lines beyond the station, runs
through the village on arches 7.5 m up and comes down across the middle of the loop to rejoin
after Ashby Vale. A goods train takes it after every other call at Millbrook; it is one block.
A layout may have several such lines (`high` as a list, each `{ points, service, every }`) and
may list services that live on the outer line (`outerServices`: straight on at `rejoin` points,
the branch at `fast` points). Otherwise a train takes whichever way at a set of points reaches
the next stop it serves soonest (`_pick`, `_stopBeyond` in `src/train.js`, looking 1200 m
ahead), which is enough for any loop with a stop on it; `tests/routes.test.mjs` runs a small
layout (`tests/fixtures/two-lines.mjs`) to check all of this.

A siding ends at buffer stops: the `BUF` piece, whose far end is the only end a layout may
leave unjoined. Points that lead only to buffers are `dead`: the auto-driver never takes them,
even set by hand, but a driven train does, and it comes off if it meets the buffers at more
than 4 m/s. Ashby yard, outside the outer line opposite Ashby Vale, is a shunting yard (layout
`shunt: { root }`, `src/shunt.js`): a loop off the outer line is its reception road (in at
`yardIn`, out at `yardOut`), and off that a 69 m lead and a straight diagonal ladder of
right-hand points fan five sidings 15.78 studs apart. Yard track is `yard` in the network: it
holds no blocks, has no signals and no levers, the pilot sets its points, and yard stock is
`unsignalled` (it never claims a block). With `pilot: false` in the layout's `shunt` nobody works the yard: no
pilot is put in it, and its wagons stand until a train takes them (the coupling test line's). Wagons a layout
leaves on any other track are its `standing`: see "Wagons on plain track".

A layout may name its trains (`trains`, planned by `planFleet` in `src/fleet.js`): then those run,
all of them unless `?trains=` says fewer, the cameras open on the first, and `?loco`, `?consist`
and `?service` change that one only (`?coach`, `?n` and `?s` do nothing). The default line names none.

A goods train (or one of the service `shunt.service` names) makes a trip to the yard after every
third call at a depot, if the yard will book it (one at a time): its service becomes `trip`, it
keeps to the outer line round to the reception road and stands at the stop there
(`type: 'yard'`, no building), held, while the
pilot draws up to three wagons off its tail into a siding and couples a cut from another siding
on (`Train.split`, `Train.join`). Then it is a goods train again and goes on to Millbrook.

A train under the player's hand can go in too (set `yardIn` with its lever, the yard's own
points with P). Meeting anything in the yard at more than 4 m/s is an accident: both come off,
and are back on after 90 s without the crane. Slower, it buffers up; a cut of wagons couples and
goes with the train until set down (Y, or the button that appears): in the yard only in an empty siding, outside it on any
plain track ("The edge of the yard", below). The pilot
stops work while such a train is in the yard and, if it had nothing in hand, stands clear on the
wagons in one of the sidings.

The engine shed (layout key `yard`) is sized and placed by `src/shed.js` (pure): `stalls` roads
(6), `open` of them at each end of the fan with no roof (0), each `road` studs long (112) and
roofed from `roofFrom` m up (16). The table stands where the lines of the two `TTE` pieces cross,
or midway where they face each other on one line 96 studs apart (a through shed: the fan on the
side away from the running line, or as `side` says). `look: 'works'` changes where an engine
stands (nose 2 m out of the doorway, 3 m clear of the pit; the middle of an open road) and what is
drawn: `src/shed-look.js` instead of the plain boxes in `src/yard.js` (`tests/shed-look.test.mjs`
fails if anything it draws comes within 2.3 m of a track, or under 5.2 m over the rail). Where its parts come is worked out from the length of the roof
(`shedSizes`), which must be 12 m deep or more; what has no room is left out, and so are the coal
stage, the water tower and the lamps where a track is in the way. Six roads or fewer with none open fill as they always
did (`[1, 4, 2, 3, 0, 5]`); otherwise from the middle outwards, two roofed then one open.

Thornfield's shed (`shedRuns` in `generators/thornfield-line.mjs`, 2026-12-27) stands in a loop off
the south line with its turntable in the middle, the roads on and off shed one straight line
through it: eleven roads on the side away from the south line, seven under the roof and two open
at each end. The loop uses the straight between the dogleg and `northOut`, 432 studs from the toe
of `shedIn` to that of `shedOut`: R104 out to 45 degrees, a cut straight (`SX2393`), R104 back to
a `TTE` piece at the pit's edge. The table's middle is 22.3 m from the south line and the back wall
25 m from the north line (`tests/thornfield.test.mjs` keeps them at 22 m and 5.5 m or more).
Run in the browser by script (4,179 s in two runs: Brindle and Gadfly
off shed and home, four trips home in all, no clash; in the second run none over 4.5 m/s on the loop); seen in three stills.

A run may post a speed limit of its own (`limit: 4.5` on the run, metres a second; `seg.limit`):
`curveLimit` in `src/limits.js` is never more than it, so the auto-driver and the desk keep to it,
and `speedBoards` stands a board where a train meets it, as on disused track. The loop has one
on each road, so a board stands at the way in and another on the road off shed,
just beyond the pit (`speedBoards` looks no further back than a turntable).

A through shed's table is a through road (2026-12-27, `through` in `src/yard.js`). With nothing in
hand the shed swings it to the line of the two roads and leaves it there, `lined`: its track is then
joined to both `TTE` ends and is a block of its own (`tableSection` in `src/signals.js`, called by
`yard.signal()` after `buildBlocks`), taken like points together with the road off shed, so no
train stands on it for want of road beyond. A ground disc 4 m short of the pit guards it. A train
given it has the table `held` until its tail, and that of any wagons in tow, is 3 m past the pit.
A train that is on the road on shed, or has been given it, has the shed finish its job, start no
other and swing back; one that only has it on its route does not. To begin a job the shed takes the table out of the line (`part`):
the track is cut, routes over it end at the pit, and the road on shed is `shut` (`seg.shut`, what
holds it: `_signals` in `src/train.js` reads a route that ends there as a red signal, 10 m short).
Past that disc at danger, a train is derailed at the edge (`derailed.into`, "the turntable pit") and
the shed stands still while a wreck lies within 3 m of the pit. An engine of the shed's is taken
once its front is on the table if its own driver is bringing it home; in the player's hand, or with
wagons in tow, it crosses like any train (given back while its front is on the table, it is taken). The auto-driver
sends nothing else this way: `shedIn` is still `dead` and `toShed`, and neither the crane's search
nor the search for a stop looks over the table. The crane takes the points of the road on shed as
its own search says, whatever the player set them to (`sw.through`), or it would never reach a train
at the pit. It is let into the wreck's sections, so once the train is back on the rails and waits
for the table no signal stands between them: the shed has the crane keep clear of its tail and ask
for nothing beyond it (`spaceOut` in `src/yard.js`, `follows` and `_roomBehind` in `src/train.js`), and it
crosses after it. A train at the pit is a wreck (`derail(side, true)`), never a minor derailment; a shed
engine, which has no accidents, has them for that one call. The first world's shed has none of this.

The engine shed's roads end at the turntable with the `TTE` piece (the other end a layout may
leave unjoined). Points with one way leading to a turntable are `toShed`; a train with
`toShed` set takes them. A route may run from signalled track on to track with no blocks and
back (`_signals` in `src/train.js` skips what has no block and asks for the first block beyond).

The default line is double: an outer line runs right round, 16 studs outside the main line
(R160 corners outside R144). A crossover is two sets of points, branch to branch. A layout names
points as `fast` (main to outer) and `rejoin` (outer back to main): a train driven with the
regulator at 95% or more takes the fast points and stays on the outer line until the regulator
drops below half; everything else leaves the outer line at the next `rejoin` points. The goods
depot is on the outer line, and a works siding outside it is the breakdown crane's home.

A train whose speed gives more than 58.5 m/s² sideways on a curve derails (`_tooFast`, `_wreck`
in `src/train.js`; the figure is the user's choice, see `memory/accidents-wanted.md`): 177 km/h
on an R144 corner. It keeps its blocks so the signals protect it. `?accidents=off` disables
derailing.

A derailment and an accident are two things (the user, 2026-12-27; `Train.derail(out, accident)`).
A **derailment** (`derailed.minor`) is the usual one: the engine and a vehicle or two drop beside
the rail, upright, within 8 m, "off the rails", and are set back in 3 s once lifted. An
**accident** is coming off far too fast (a push 2.25 times the tipping one, 1.5 times the
tipping speed on old track, or faster than `WRECK_SPEED`, 28 m/s, on any curve): it ploughs on up
to 45 m, lies on its side, "wrecked", and takes 7 s to set back. Running into a train is judged by
its speed (`meeting` in `src/couple.js`, from `meet` in `src/wagons.js`): buffers meet at 4 m/s or
less, and above it both trains come off, the small kind. A train with `accidents: false` (the crane) never comes off at all.

The breakdown crane (a train with `home`, `outer` and an `errand`; worked by `breakdown()` in
`src/main.js`) comes for both. Wrecks queue, the longest there first, and each says in its
status how long the crane will be or its place in the queue (`rescue`). On its way the crane
hurries (`hurrying`: `HURRY` 40 m/s, curves at `HURRY_CURVE` 2.8 times their limit, the shortest
way at every points: `_seek`, a shortest-path search of the line as far as once round, never the
branch of a way in only), passes into sections held only by the wreck (not one with wagons standing in it), and every other train with its own
driver gives it the road (`giveWay`: it takes no section on the crane's way ahead unless
already on it, "waiting for Old Samson to pass"). Once on each errand it lights a rocket (the user,
2026-12-27: "a single use rocket boost (per journey) along a straightish stretch would be
hilarious"): when it is away (over 15 m/s) and `_clearRun` finds `ROCKET_RUN` (450 m) of road
ahead with no red, no sharp curve and no stop, it goes up to `ROCKET` (75 m/s, 270 km/h) at
`ROCKET_PUSH` (5 m/s²) for at most `ROCKET_BURN` (20 s), "rocket away", and keeps a brake as
fierce for the rest of the errand; `burning` is the flame, which `rocketFlame` in `src/main.js`
draws out of the tail of its train with a trail of smoke, and `Sound.rocket` the bang and roar.
It makes for the engine of a train that is only off the rails and the middle of a wreck, and
stands abeam on the next track if that is no more than `OWN_TRACK` (600 m) further round than
the wreck's own, where it can only draw up `SHORT` (14 m) behind the last vehicle; it swings its
jib over, and the train is drawn back on. A
queued wreck lying across its road is done first. Where a train stands held between it and the
wreck it cannot draw up: after 6 s its gang walk forward (`errand.far`, 30 s instead of 6, the
jib left alone, "gang walking up"). A rail explorer (an engine with `oldTrack`) may be put back
by the player at once (`Train.recover`: I, or "Back on the rails" on the desk); the crane then
drops that job and goes to the next, or home. With no crane (`?crane=off`), or if none has reached it, a
train rights itself after ten minutes. Measured in Thornfield by script
(2026-12-27, the usual traffic, six trains derailed in turn where they were after 30 s): the
crane's way 3.6 to 5.9 km (the shortest there is going forward out of the works: the lap is
7.6 km), reached in 114 to 184 s, each back on about 9 s later, the rocket lit every time for
5 to 8 s and 194 to 220 km/h; no clash. The user asked for three minutes. A driven engine tops out near
209 km/h; the auto-driver stays far inside the limit.

The track is drawn in one of two looks, `real` (ballast, timber sleepers) or `brick` (studded
toy-brick track, generic and unbranded): `?track=brick` or the K key. Both must keep working.


## Mines

Built 2026-12-28/29 (the mission's first plan). In no world a player can pick yet: only the test line has one.

**What a scene says.** A hill may say it is a mine (`mine` on one of `terrain.hills`: its `name` and its
`caverns`, each with a `name`, a label it is `near`, `alongM` past that label, `lengthM`, `halfM`, `crownM`,
and `lamp: true` or `glow: "#rrggbb"`; the contract is in `generators/INSTRUCTIONS.md`). Nothing else in a
layout changes: the mine is the track under that hill, as the hill has it covered.

**What `src/mine.js` makes of it** (pure). `mineParts` makes the track under such a hill one hollow of
parts: a gallery along every piece of track in the tunnel, as wide as its bore (standard or narrow:
`boreFor` in `src/tunnel.js`) and drawn on 6 m out of a mouth (`MINE.out`) so its walls run square to the
opening; the caverns the scene names, each easing in from the bore over 6 m (`MINE.ease`); and a bay for the
lever each side of every toe (`MINE.bay`, 1.6 m half-width at the lever, drawn out from the lever, 1 m behind the toe, to 0.6 m at 5 m behind it:
`bayBack`, `bayEnd`), so that the lever is seen from a train coming up. Each part is a line with a width, and
the hollow is all of them together (`mineField`: how far a place is from rock, `sd`, and how high the roof
is, `roof`; `inside` asks whether a place is in the open, `holds` whether a camera there is still in the mine), so a junction needs no rule of its own:
its two roads are simply in one room. A mouth is where the tunnel begins, as `src/tunnel.js` finds it, and
outside its plane all is rock; close to several mouths that face the same way, what is outside every one of
them. `depthAt` is 0 at the mouth and 1 from 25 m in (`MINE.deep`), by the straight distance to the mouth and,
within its reach, no more than four times the distance in from its plane. It reports, and throws nothing: a
cavern that is left out (a label the layout has not got, a figure missing, a line that runs past the end of
its track or is not all in the tunnel, a hill less than 1 m over its roof), points that lie across a mouth,
two mouths that face away from each other within 10 m or so, and (`thinRock`) two roads with under 1.2 m of
rock between them for 5 m or more. `buildMines` writes each to the console as `mine "<name>": ...`.

**What `src/mine-look.js` draws** (`buildMines`, which builds in Node). One `cave` mesh for each mine: marching
squares over the field at 0.75 m (`MINE.grid`), a floor at 0.1 m, a roof
and walls cut every 1.2 m of height or so (uneven by up to 0.4 m), no corner of the roof nearer a wall than 0.35 m and
no slope of it over 1.5 in 1 but where a bore's own arch is steeper (before it is roughened: up to 0.45 m is added after, so a drawn facet may be steeper; and all of it 3 cm over what the bores need, for it runs straight from corner to corner where an arch bends), 78 triangles a metre of track in the test mine. The rock is pushed outwards by up to
0.45 m of smooth noise (`rockNoise`), never past the middle of the rock there, so none comes out in the next
road; every face is turned inwards and there is no outer shell. A set of timbers (`sets`, instanced) stands every 6 m of gallery and one 1 m outside each mouth: posts, rakers and a cap
of two timbers that follow the bore's arch from outside it, left out in caverns, bays and junctions. Its lamps (`lampSpots` in `src/mine.js`) hang one in each cavern, 0.6 m under its crown, and one every 22 m of gallery
(`MINE.lampEvery`, all the galleries taken as one length), 0.35 m under the roof: a fitting ends 4.9 m over the datum in a narrow gallery, 1.7 cm over Brass Halcyon. A cavern with `glow` has no fitting but veins of
ore in its walls (`ore`). At each mouth stand the curtains and the card that keep it dark from outside and light from inside
(`docs/agents/daylight.md`, "Underground"). The group's `userData` says which mines there are (`mines`), which
one a place is in (`at`), how deep (`depth`), whether it is lit (`lit`, `light(on)`), and whether the map leaves a
piece of track out (`hides`); `update(dt, camera, day)` runs each frame.

**What `src/tunnel.js` still does for a mine.** It judges where the tunnel is, and so where a mouth is (the cutting is `makeGround`'s), lays the
hill's skin over the cutting and the lid as for any tunnel, and stands the portal, in `LOOKS[style].rock` instead of brick, one for each mouth
(it looks 0.02 m past a mine's mouth for the next piece, not 2.5 m, so a mouth 1.15 m before a joint gets no second portal).
Over the portal's 4.6 m (`MINE.portal`) the cave has a floor only, and its walls and roof begin just
inside the portal's inner end, 0.1 m or more behind its face, since two surfaces in one place showed as torn
patches. Under a mine it lays no lining and no cinders.

**What stands at a junction.** The chamber is the two roads' galleries and the two bays together. In a bay the point lever,
2.7 m out from the toe and 1 m back on the side with more room (`LEVER`, `leverSpots` in `src/levers.js`), with a bulb over it, 0.07 m, 2.4 m over the datum,
always alight and hung on nothing (`lever-bulbs`); and the points' own lamp, white or amber, 2.9 m out on the side
the branch does not use (`src/world.js`): in the other bay at the test line's `j1`, in the lever's at `j2`. One weak real light (`lever-lamp`: 8, 7 m, the lamps' amber) goes each
frame to the bulb nearest the camera. The bay's tail, which runs from the lever, 1 m behind the toe, out to 5 m behind it, is what lets the lever be seen from the cab coming up.
A speed board stands where it would in the open (`docs/agents/known-gaps.md`).

**Rules a layout must keep** (in `generators/INSTRUCTIONS.md`, where the hills are): a mine's hill may stand over points and
narrow-only and four-rail track, not over a stop, raised track, a yard or a shed; one mouth, on plain track, with no points
within 15 m of it either way; each cavern wholly where the hill stands at least 4 m over its `crownM`, with `halfM` no more
than 1.2 times the hill's height over the track there less 4.6 m; two roads that do not meet at points under one bore's
width apart, or with at least 1.2 m of rock between them, or in one cavern; all of a mine's track under its one hill.

**How it behaves.** *Light:* black at every hour by where the camera is, the head lamp's beam and the lamps the only light;
a lit cavern's lamp burns always, the ore glows, and everything else waits for the mine to be lit (`?lit=1`,
`game.mines.light(true)`; K keeps it): `docs/agents/daylight.md`, "Underground" and "Lamps in a mine". *Levers:* one in a mine
is thrown only with the camera in that mine (`leverReach` in `src/mine.js`); P is not held back. *Cameras:* while the engine
is in a mine the views go into the gallery (`viewIn` and `boredAt` in `src/mine.js`, used by `src/cameras.js`):
on the track, 3.1 m up (`MINE.eye`), 9 m ahead of the way the train is going (`MINE.ahead`), or for Rear lookout always 9 m behind
its tail. Cab, Free and Walking keep their own places. A camera the mine `holds` is left where it is; one
in the rock is put on top of the hill. The rig asks for the mines through `rig.mines`, set in `src/main.js`, since K makes them
again (K makes the whole mine afresh, lamps, bulbs and all, in the new look; about 0.6 s in the test line's page). *The map:*
a piece of track whose middle is quite dark (`mapHides`: depth 1) is left off until its mine is lit, and the mine's name stands at
its first mouth in the list of places (`src/map.js`, `hides`, `repaint`).

**One section.** All of a mine's narrow-only track, its points and both their roads, is one plain block with no signal
(see "Gauge" above), so one train is in the mine at a time and a second is held before it until it is free. An engine
standing outside the mouth, facing in with its reverser forward, asks for 150 m ahead and so holds the whole mine though it is not
in it; one that backs out gives it up once it is through. On Auto no train goes in: the auto-driver is not sent up a road that
ends at buffers by a lever thrown by hand, and with the points on auto a train makes for a stop it serves, and no stop
is in a mine (the test line, the one mine so far, has no stops: with none down either road a train goes straight on,
past the mine's points).

**The test line** is `generators/mine-test-line.mjs` (`?scene=scene-mine-test`, made a pack by
`generators/scene-mine-test.mjs`; in no list of worlds). Brass Halcyon stands at `start` by the buffers; `steam` points lead
to the charging road (`steamRoad`); straight on, `stdEnd`, the changer `ch`, then four-rail track to `mine` points, whose
straight way is the exchange siding (`exchange`) and whose branch goes into the hill: `mouth`, the lit first cavern (`canary`,
cavern `first`, 26 m, crown 9 m), `railEnd` where the four-rail track ends, then narrow: `j1` (its branch to the dead end `lost`),
two radius-36 curves, `j2` (its branch round three more to `worked`), and straight on to the ore cavern (`ore`, cavern `ore`,
34 m, crown 11 m, glowing `#ffb060`) and its buffers. The one signal is on the way to `steam`. `?stand=<label>,<m>` stands the
train in it (`docs/agents/urls.md`); `?points=mine:branch,j1:straight,j2:straight&drive=0.25` alone does not take it in (the route
the train planned on Auto is kept: `docs/agents/known-gaps.md`).


## Disused track

A layout run with `old: true` is track nobody has kept up for thirty years (`seg.old`, set in
`compile`; the user, 2026-12-27: abandoned rail at Garrow Foundry, "a fun place to explore by
rail", with a long approach). What follows from it, all in the engine:

- Drawn by `buildTrackMesh` (`src/world.js`, real track only): rust rails with no bright top, grey
  sleepers askew with one in six gone, a turfed bed, rank grass in the four-foot, brambles and
  saplings on the bed's edge (never in a set of points or in the rails of a track alongside).
  `src/scene.js` leaves two fence panels in five beside it and none on built ground.
- `curveLimit` (`src/limits.js`) gives `OLD_LIMIT` (4.5 m/s, a "10" board at the way on) on every
  piece, straight or curved; above `OLD_TIP` (9.5 m/s) `_tooFast` in `src/train.js` derails the
  train (`oldTip(engine)`: an engine whose roster entry gives `oldTrack` stands that many times the
  limit instead; Gadfly 3, so 13.5 m/s, 30 mph; such engines are the "rail explorers", the user's name for the class, and say so on their card); vehicles lurch and dip with distance run, not with time, so it holds under `?step=0`.
- A signal standing on old track that guards a section wholly of old track is a relic in either
  style (`sig.dead`: a leaning grey post, arm hanging, no lamp). It still guards its section.
- Thornfield's is the foundry line (`foundryRun`, `foundrySidings` in
  `generators/thornfield-line.mjs`): 2.2 km off the down line at `foundryIn` (east side), west
  behind the wooded hill, south through Garrow Foundry (label `foundry`, points `fdyA` and
  `fdyB`), and back to the down line at `foundryOut` (river side), closed by `exact`. Siding A
  is facing (straight in, to buffers inside the casting shed's far end); siding B is trailing and
  has to be backed into, and the dead tank engine stands beyond its buffers. The foundry pack is
  placed `onLine` and built round the three roads (`generators/INSTRUCTIONS.md`). No timetabled
  train goes there: the player sets `foundryIn` and takes an engine down.

## Passing a signal at danger

A train under the player's hand is stopped short of a red signal (`_signals` in `src/train.js`),
and the desk and the status line say whose train has the line ahead (`_blocker`). Held so, the
player may pass it (`Train.passDanger`: Z, or "Pass at danger" on the desk, shown only then; the
user, 2026-12-27: "a mode to ignore semaphores and risk having an accident"). The train then
takes no section it cannot have: the other train keeps it and its points lie as that train has
them. It goes at `DANGER_SPEED` (6.7 m/s, 15 mph) at most, and `danger` ends when it is out of
every section it went into that way with nothing held against it ahead. While it lasts, `meet` in
`src/wagons.js` judges its meeting with a train on its own route, ahead or behind, by the closing
speed: buffers meet and both stand, or above 4 m/s both come off to opposite sides and each names
the other (`derailed.into`, on the desk), but for one whose `accidents` are off, which stays on.
Across a crossing on the level, or side by side at converging points (where the other comes on to its
road already overlapping it), it comes off, at over 0.5 m/s, if it comes within 7 m of a vehicle of
the other train, and the train struck is not moved. Each meeting is told in `game.meetings`. A train with its own driver never passes a signal, and handing the train back ends it.

## Wagons on plain track

The rules are in `src/couple.js`, which is pure: what a meeting at each speed is, who couples, where wagons may be
set down and what finds a hidden thing. Most of its figures (`MEET`) are the yard's own, and the yard and the
buffers read them from there; `easy`, `standOff` and `tell` are new. A meeting is a coupling at 2 m/s or less, a jolt up to 4 m/s and an accident above, and never an
accident with `?accidents=off`.

**A cut** (`src/wagons.js`, `buildWagons`) is wagons standing on plain track: a `Train` with no engine, as `Train.split`
leaves one, `unsignalled`, so that it asks for no block and holds none and a train may stand in its section and couple to
it. It is never in `trains`. `stand` puts one at a place and throws if any part of it would be on points, the changer, a crossing or a
turntable (`setDownFault`), or on the track of a yard the world has; `adopt` takes over a train already standing, `release` lets one go.
A standing cut is not stepped; one off the rails is. A hidden cut is found by a train in the player's hand within 40 m
(`comesUpon`). `Train.spanOf(other)` says what stretch of a train's own route another train or a cut stands on; it is
right only where no piece comes twice on that route.

**Its marks.** In place of a block, each piece under a cut has the cut in `seg.wagons` and that piece's block has it in
`block.wagons` (Sets, absent or empty where no wagons stand; only `src/wagons.js` writes them). What they do:

- A train with its own driver waits at the signal of a section with wagons in it, as if another train held it; the cut is its
  `_blocker` (named `wagons`). In a section that is its own already, it stops `MEET.standOff` (10 m) short of wagons ahead
  on its route (`Train._wagonsAhead`: wagons set down before it was handed back). The breakdown crane is held at that signal too.
- A plain section's signal is red while wagons stand in it, unless a train has the section set.
- A train in the player's hand is let in as if the section were empty: the signal clears for it, and nothing slows it.

**Picking up** is at the train's tail, by a train in the player's hand. `wagons.near(train)` is the nearest cut behind the tail on
the train's own route, as the points lie, up to 30 m off (none for a train going faster than 4 m/s, or for a cut off the rails or still hidden);
the desk then offers `Couple (2 wagons 11 m behind)`, on the Y key too. `wagons.couple(train)` draws the train up:
`meet` works its reverser, brake and regulator at each step, at 1.6 m/s, until it meets something or 40 s have gone. It can
as well be backed on by hand. In a yard that is worked, the yard's own wagons couple as they always did.

Trains meeting trains are judged in the same place, and only for one that has passed a signal at danger (above).

**What a meeting does** (`meet`, each step, for the end the train is moving towards):

- Up to 4 m/s, or at any speed with the train's `accidents` off: the train closes up to 0.6 m and stands. If its tail met them,
  `canCouple` is asked of its last vehicle and the wagon next to it, on the piece under the tail: the wagons couple, or the
  desk says why not. Met with the front, the train stops and nothing couples.
- Faster: both come off, to opposite sides. The train waits for the breakdown crane as after any derailment; the wagons put
  themselves back after 90 s (`derailed.selfRight`). They have `accidents` off, so they are forced off (`derail(out, accident, force)`).
- The breakdown crane waits at the signal of a section with wagons in it, even one the wreck holds. If the wreck lies in that
  section, or the crane would have stood in it to work (`_placeAbeam`), the wagons are part of the wreck: after six seconds it
  has arrived, and its gang walks the rest (`errand.far`). Wagons in a section before that one hold it there. (Let in, it was
  shut in by the wagons when its work was done, and held their section against the player coming to fetch them.)

Coupled wagons are part of the train (`Train.join`): they are in its length, hold its sections and change gauge with it, none of
which the yard's towed wagons do. `Train.picked` is how many vehicles at its tail came so. A cut that faces the other way has its
vehicles put in the other order, each where it stood. Each meeting is told to `onMeet` as `{ kind, by, into, speed, coupled }`
(`kind`: `couple`, `jolt` or `accident`; `speed` in m/s; `coupled`: how many vehicles), but not one under 0.3 m/s that couples
nothing; `game.meetings` keeps the last fifty, with names for trains.

**Setting down** is where the train stands, by `wagons.setDown(train)`: the desk's `Set down 2 wagons`, or Y with no wagons
near enough to couple. All that was picked up on plain track is left at once, as one cut in the order it stands (the last
`picked` vehicles); the wagons a train came with are its own and are never set down. It gives `''`, or why not: `nothing is
coupled`, `stop first` (over 0.3 m/s), or what `setDownFault` says of the pieces under the wagons to be left (not on points, the
gauge changer, a crossing or a turntable; what the engine stands on does not count). A wagon keeps the gauge it is set to.
The cut marks its sections at once, so a running line is closed behind the player's train, to every train with its own
driver, until the wagons are fetched. Buffered up to them still, the train is not offered them again until it has drawn
clear. A train off the rails sets nothing down (`the train is off the rails`).
Setting down brings the train to a stand and calls off a draw-up, the yard's too (`shunt.callOff`).

**The edge of the yard.** A worked yard (`src/shunt.js`) couples at either end and tows its wagons as trains of their own
(`shunt.towed(train)`); the line couples at the tail and makes them part of the train (`train.picked`). Each way holds on its own
ground, and wagons change hands only by being set down. `wagons.setDown(train)` is the one way in, and takes the yard's wagons in
tow first, then, asked again, what was picked up:

- In tow, any part of them on the yard's track: the yard's rule and words (`shunt.setDown`: an empty siding, clear of its points).
- In tow, all of them out of the yard: the line's rule. The yard lets them go (`shunt.letGo`: out of its `stock`, in tow no more)
  and `adopt` takes each cut where it stands: it marks its sections, and is picked up at the tail like any other.
- Picked up, any part of them on the yard's track: `shunt.setDown` again, which takes them for the yard's own if they stand in an
  empty siding clear of its points. Refused, the train is whole again. All the yard's stock faces away from the root (`front` and `rear` measure it so),
  so a cut pushed in ahead of its engine is made again facing that way, its vehicles in the other order, each where it stood.
- Picked up, all of them on plain track: as above.

What a train has in tow out on the line meets standing wagons as the train's own ends do (`meet` asks for each cut in tow
too): pushed on to them it closes up to 0.6 m and stands, or above 4 m/s the engine and the standing wagons come off (the cut in tow
stays on). Nothing couples unless it was the train's own tail that met them, and with a cut in tow behind the tail
`wagons.near` offers nothing. The desk has one Set down button: it counts what the next press leaves, the yard's wagons first.

An engine off an engine shed with wagons picked up on the line is, like one with a yard's in tow, a train with wagons
(`laden` in `src/yard.js`): its own driver does not make for the shed, and it is not taken on shed. This holds at both kinds of shed: at the
first world's the wagons once stood across the table for good.

A siding the pilot has chosen for wagons it is about to bring (`job.to`) looks empty until they are in it. Wagons set down there
call its job off if it is a sort whose cut has not moved yet (the pilot goes back to the lead); otherwise they are refused: `the
pilot is bringing wagons into that siding`. The pilot standing clear of a driven train stands behind the first cut that leaves it
room off the points.

The yard books no train for an exchange that has wagons picked up on the line. A cut brought back may be longer than the pilot can
handle (`CUT_MAX`, 37 m: with it and the engine in the neck there is no room for more): the yard takes it, and the pilot neither sorts it nor
gives it to a goods train.

**A layout's own** are its `standing: [{ at, alongM, rake, facing, hidden, gauge }]`: each entry a cut with its front `alongM`
beyond the label. `facing: -1` stands it against the way the line is laid; `hidden: true` leaves it to be found:
until then the desk does not offer it and `wagons.shown()` leaves it out, though it is drawn all the same (no standing wagons, hidden
or not, are on the map or in a list yet); `gauge: 'narrow'` sets those that can be narrow, on track that carries it. An entry that may
not stand where it says is left out with a warning (`tools/run-world.mjs` throws). `game.wagons` has them in the page,
`game.meetings` the last fifty meetings (above), and `tools/run-world.mjs` prints both. A yard's own wagons are not in `standing`: its
`shunt` makes them, and with `shunt: { root, pilot: false }` nobody works that yard and they stand there until a train takes them.

**The coupling test line** is `generators/couple-test-line.mjs` (`?scene=scene-couple-test`, made a pack by
`generators/scene-couple-test.mjs`: run that after changing the line, since a test compares the two; in no list of worlds):

```
├─ start ──────────────── yd ── west ────────── in ── mid ────── east ── stdEnd ─ ch ── four ── fork ── stub ─┤
        ╞══ y1 ─ yardStem ╱          ├─ siding ╱                              (four rails)       ╲ deep ─┤ (narrow)
```

West is on the left, and the line is laid from west to east. The points `yd` and `in` have their toes to the east: an engine
at `mid` that faces east backs into the siding, and a train from the east runs forward into the yard (two sidings, no pilot).
Its sections: `start` to `yd` 156 m; the points `yd`; `yd` to `in` 276 m (`west`); the points `in`; `in` to `fork` 556 m (`mid`,
`east`, `stdEnd`, `ch`, `four`); the siding 102 m; the points `fork`; the stub 33 m; the narrow road 61 m (`deep`); the 14 m
between `yd` and the yard. The yard itself holds no blocks. With sections of 200 m at most (`buildBlocks(track, start, [], 200)`)
`mid` and `east` are in different ones, and `east`'s has a signal of its own.

## Semaphores, colour lights and speed boards

A world's signals are drawn as semaphores or as colour lights (`signalStyle` in `src/worlds.js`:
`?signals=semaphore|lights`, else the player's setting `signals`, else the world's own: semaphores
in Thornfield and any world not listed, colour lights in the steelworks and Ashby Vale; the user,
2026-12-27). The blocks, aspects and what trains do are the same either way: only
`buildSignals(net, ground, others, style)` differs, and the panel's choice rebuilds it in place.

Semaphores (`src/semaphore.js`) follow British upper-quadrant practice, chosen by the user: a red
stop arm with a white stripe, level for danger and raised 45 degrees for clear, pointing left of
its post with the lamp to the right; a yellow fishtail distant arm with a black chevron under a
stop arm that can show caution (one into plain line with a signal beyond); a lamp by each arm
showing red, yellow or green. A junction signal is a bracket: the tallest doll is the way
straight on, and a lower doll stands on the side each branch leaves by (`LEFT` in
`src/signals.js`; the colour lights' route arms slanted the wrong way until this was checked),
and only the arm of the road that is set clears. Signals abreast stand as dolls on one bridge
(boom 5.5 m up, not hung under it). A signal on a road that only joins the line (`seg.spur`,
`sig.ground`: off shed, out of a siding) is a ground disc, white with a red bar, turned 45
degrees for clear. Arms move with a small bounce (`showSemaphore`, by the frame's `dt`; with
none, a long one or `?step=0` they are simply where they belong). Checked against Wikipedia's
"Railway semaphore signal" and "Railway signals in the United Kingdom" (read 2026-12-27): arms,
colours, discs and lamps as there; which doll is tallest varied by railway.

Speed boards (`src/limits.js`, pure: `curveLimit`, `boardMph`, `speedBoards`) stand only with
semaphores: cut-out numerals on a post, miles an hour in fives, at the way on to each curve slower
than the line, unless a curve as slow lies within 250 m behind. Nothing marks where a limit ends.
The limits are the auto-driver's own curve speeds (R144: 20; R600: 40; the line: 45), so nothing
about running changed. The desk shows both units: the dial's inner ring and a figure in mph, a
yellow mark for the line's limit here (`Train.lineLimit()`) under the red one for what is
permitted, and a line of text with the next lower limit and how far off it is.
