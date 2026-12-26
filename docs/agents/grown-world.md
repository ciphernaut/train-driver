# A grown world
Moved from AGENTS.md on 2026-12-26. Read this before working on a grown world (`?world=`).

`?world=<seed>` grows the world (`src/grow.js`, called from `src/main.js` after the scene pack
loads; the pack itself is not changed). A layout names two places where it may be cut
(`grow`: the west ends of the two long sides of the default line). Everything east of the cut
moves away by `?long=` pieces (default 420, 1.9 km) and new double track is laid in each gap:
straights, and loops that go out and back through square corners (main R160 with the outer
line's R144 inside it on a left turn, R144 and R160 on a right), so every piece stays on the
16-stud grid and the loop closes by counting. A try that comes within 80 m of old track, 60 m
of itself, or into the scene's lakes, woods, towns, hills or stops is thrown away and another
made (up to 80, each with fewer and shallower loops). Then: halts on long straights (the
layout's first station pack, an invented name, a hamlet of the scene's cottages, church and
farm), hills over other long straights (a tunnel or a cutting), and woods and lakes beside the
new line, placed by `at: [x, y]`; the scene's scatter counts grow with the land. The land is no
longer always 2600 m square: `sizeM` goes to `buildTerrain` and `buildScenery` (a scene that is not
grown may ask for its own size with `terrain.sizeM`; a grown world's wins). The same seed
always gives the same world; `tests/grow.test.mjs` checks that, and that the line closes.

Also grown: a goods depot on the outer line of a straight of 84 pieces or more (crossovers
as at Millbrook; its `Leave` points join `rejoin`; the layout's depot pack, an invented
name); rivers (`terrain.rivers`, points on the plan), each crossing the middle of a plain
straight square on and wandering both ways to the edge of the land, or to a lake where it is
hemmed in, 75 m clear of all other track; and, when a kit is given (`kits`, loaded by
`src/main.js` from `packs/kit-*`; `?kits=off`), one patch of dry country about 600 m in
radius astride the new line (`terrain.countries`): sand for grass and fields, the kit's
scatter (`on: 'dry'`) in place of the scene's, and the kit's hamlet at a halt inside it. A scene may lay
patches of any kind of its own: a scatter rule's `on` is the `kind` of one of `terrain.countries`.

The ground digs a river's channel under the track too (`makeGround`: `gully`, `stream`),
and `src/bridge.js` carries each track across on an iron truss with stone abutments and a
pier for every 40 m; tracks abreast stand side by side. No signal within 30 m of a bridge.

For a long line: the track is drawn in 400 m patches (rails and ballast out to the haze,
sleepers to 520 m: `buildTrackMesh`), the nearest-track search and the joining of track ends
use buckets, `track.lapM` is once round the main line (trains start evenly round it, the
crane searches that far, the yard keeps a booking a fifth of it in seconds).

