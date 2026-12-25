# A steelworks world: the district, built with today's engine first

Status: approved by the user, 2026-12-25 ("approved!"). What the user said is quoted or marked
**user**; everything marked **my call** was filled in by the agent and stands unless overruled. Read by a builder check;
its five questions were settled as my calls and are marked "(builder check)".

## Intent

A second world beside Ashby Vale: a huge steam-era steelworks and the district that feeds it,
where the railway is the show. The user asked for: "supply lines in at higher elevations,
fly overs, massive smelting plants, plenty of shunters, river bankment and bridges", then added
"coal mines, ore mines, coal supplies to smelters, coal supplies to power station, eventual
electrical supply station", and that electric locomotives under wires should come later.

The user chose the order **world first**: build the district now with the engine much as it
is, so there is a place to look at, then lift the engine's limits inside it. This document is
that first project only. The later ones are listed under "Later projects" so this one leaves
room for them.

Nothing here comes from a real works or another game. Real works were looked at only for how
such a place is arranged (materials in high, iron and slag out low, mills long and last).

## What exists today that this builds on

- A world is a `scene` pack (`generators/INSTRUCTIONS.md`, "kind: scene"): layout, stops,
  terrain, props and placement rules. `?scene=<id>` picks it; `scene-ashby-vale` is the default.
- The layout format has raised track on an automatic brick viaduct with girder spans over
  other track (`^`), one line of its own for one service (`high`), one shunting yard with one
  pilot (`shunt`), one engine shed (`yard`), rivers that level track crosses on iron truss
  bridges (`terrain.rivers`, `src/bridge.js`), hills with cuttings and tunnels, lakes, towns,
  forests, and patches of other country painted in two colours (`terrain.countries`).
- A train is routed through points left on auto towards the next stop that serves its
  `service` (`src/train.js`, about lines 303 to 380). A stop's `serves` is any list of words.
- All trains run the same way round under block working; nothing protects one going backwards.

## What is in the way (found by reading the engine)

1. **The trains are written into `src/main.js`** (about lines 199 to 262): two goods rakes, a
   works rake and coaches, services `passenger` and `freight`, seven trains at most. A scene
   cannot say what runs in it.
2. **One line of its own for one service** (`high`). The district needs several: a mines
   branch, the high line over the bunkers, the works' own circuits, the power station road.
3. **A stop on raised track** is untried: the viaduct would stand where an ore bunker must,
   and a stop pack stands on ground 0.35 m below its rails.
4. **The scene model's budget** is 60 thousand triangles and 6,000 for one placed prop, and
   six chimneys to a scene. A blast furnace plant will not fit, and a works has more chimneys.
5. **Scatter in other country** is written for `dry` only (`src/scene.js`).
6. **The land** is 2,600 m square unless grown, and a layout must fit in 2,400 m.
7. **No way to choose a world** but the URL.
8. `tools/check-layout.mjs` and `tools/check-signals.mjs` check the default layout only.

## Goals

- A new scene pack, `scene-steelworks` (**my call** for the id; place names are invented by
  the builder and must be checked against real works and other games' names).
- Trains carrying each material where it goes, all at once, without a clash:

  | Service (**my call**) | Runs | Wagons |
  |---|---|---|
  | `ore` | ore mine, up the high line to the bunkers over the blast furnaces, back empty | ore hoppers (new) |
  | `coal` | coal mine, up the high line to the coke ovens' bunker, then the power station's coal stage | coal hoppers (new) |
  | `hot` | cast house under the blast furnaces to the steel shop and back, inside the works | torpedo ladles (new) |
  | `slag` | cast house to the slag bank and back | slag pots (existing) |
  | `steel` | rolling mills to the river wharf, by way of the exchange yard | coil and bolster wagons (new), existing opens and vans |
  | `passenger` | the town station and a workers' halt at the works gate | existing coaches |
  | `breakdown` | the crane, from a works road, as now | existing |

- The places: an ore mine and a coal mine in the hills at the end of a branch (headframes,
  screens, tips); a high line on arches that comes in over the stock bunkers and flies over
  the main line and the works' own tracks; three blast furnaces with stoves and a cast house;
  coke ovens with a quenching tower; a steel shop; long rolling mill sheds; a slag bank; a
  power station with cooling towers, a substation beside it and pylons carrying the supply to
  the works; a river along one side of the works with a stone quay, unloading cranes and a
  wharf, crossed by the main line on truss bridges at least twice; a town of terraces with
  its station; an exchange yard with the pilot; the breakdown crane's road.
- The engine changes needed for that and no more (below), each written into
  `generators/INSTRUCTIONS.md` and `AGENTS.md` in the same change.
- A way to pick the world in the game.
- Ashby Vale, `?scene=none` and grown worlds keep working exactly as now, in both track looks.

## Non-goals (this project)

- More than one shunting yard or pilot ("plenty of shunters": the next project).
- Slag tipping, iron pouring, wagons loading or emptying, glow, flares, dusk or night.
- Bridges for raised or sloping track over a river; embankments.
- Electric locomotives, wires or masts (**user**: later).
- Growing this world from a seed (`?world=` does nothing here: the layout names no `grow`).
- New sounds for the plant. Ambient sound stays as it is.
- New locomotives. The saddle tank works the `hot` and `slag` trains, the Garratt the ore.

## Anti-goals

- A district that only looks busy: every train must carry something from where it is made to
  where it is used, by a route a person could follow on the map.
- Anything recognisable as a real works, company or region, or as another game's level.
- A world too heavy to run where Ashby Vale runs (see "How it is checked").

## The district on the plan (**my call**, for the builder to set out exactly)

About 3.2 km by 2.4 km (the land grows to fit; see engine change 6). North is up; trains run
clockwise as in Ashby Vale, so west to east along the north side and east to west along the south.

```
  hills      ORE MINE     COAL MINE            the mines branch: a long level loop off the
  ~~~~   ┌─────●────────────●──────┐           outer line, outside the loop, with a tunnel
  ╔══════╧═════════╤═══════════════╧══════════════════════╗        ~ river from the hills
  ║                │ high line: leaves the outer line,    ╫══ bridge  ~
  ║   TOWN         │ crosses both running lines and runs  ║      ~~~~~
  ║   ● station    │ south across the middle on arches    ║  ~~~~
  ║                │                              ~~~~~~~~║~~
  ║                │                         ~~~~~        ║
  ╚════════════════╪═══════════════════════╫══════════════╝
     ● halt        │ over the works      bridge
   coke ovens ● ═══╪═ coal bunker          ~     main line and outer line: right round
   power station ● │  ore bunkers ●        ~
   substation ··►  │  BLAST FURNACES       ~     the works: outside the loop, between its
   cast house ● ─hot─► STEEL SHOP ●        ~     south side and the river
       │slag       └─► down, back into the outer line
       ▼ slag bank ●    ROLLING MILLS ●   ~
   ═══ quay wall ══ cranes ══ WHARF ● ════~
   ~~~~~~~~~~~~~~~~~ river ~~~~~~~~~~~~~~~~
```

- The main line and its outer line run right round, as in Ashby Vale, with crossovers and
  `fast` and `rejoin` points so a driven train can still go flat out and come off.
- **The works is outside the loop** (builder check), south of it, because everything the
  yard and depots need hangs off the outer line today and there is no flat crossing. The
  exchange yard is a loop off the outer line with sidings, exactly as Ashby yard. The mill
  loading bank and the wharf are loops off the outer line like a goods depot, so a `steel`
  train runs on the outer line between them and makes its trip to the yard after every third
  call, as goods trains do now. The works' own circuit (cast house, steel shop, slag bank)
  joins the outer line at one place, for the crane and a driven train; `hot` and `slag`
  trains stay on it.
- **The river comes down from the hills through the loop** (builder check): it crosses the
  east side and the south side on the level (main and outer abreast: four trusses), then turns
  west along the works' quay. Nothing raised crosses it.
- Because every train runs the same way, each flow is a loop: loaded off the mines branch on
  to the outer line, at once on to the high line, which crosses over both running lines and
  runs south across the middle of the loop on arches (clear of the river and the town), over
  the south side and into the works, level over the two bunkers, and down to rejoin the outer
  line; then round the west and north sides empty to the branch. The power station's coal
  stage is a loop off the outer line on the way.
- The high line climbs at about the gradient of Ashby's (26 studs in 70 pieces) to at least
  26 studs (7.5 m).
- The quay wall is placed props along a straight reach of the river.
- Wide radii (R144 and up) on running lines; tight standard radii are allowed in the works,
  yard and sidings (`memory/tight-radii-in-yards.md`).
- **Coke goes from the ovens to the furnaces by an inclined conveyor (a prop), not by train**
  (builder check; **my call**, the user may want a coke train instead: it needs a road from
  the ovens up to the high line). Limestone and scrap are not modelled.

## Engine changes in this project

1. **A scene names its trains.** `layout.trains`: a list of `{ name, service, locos: [pack
   ids, first that loads], rake: [pack ids], at: <label>, alongM }`. With none, the engine
   runs what it runs now. `?trains=` caps how many. In a scene with `trains`, the cameras
   open on its first entry, and `?loco`, `?consist` or `?service` replace that entry only
   when given (builder check). **My call:** the yard trips now tied to `freight` become a layout setting
   (`shunt.service`, default `freight`), here `steel`.
2. **Any number of lines of their own.** `high` may be a list, one entry per service. Before
   adding anything else, find out by a headless run what the existing "towards the next stop
   I serve" routing already does on branches off branches; add only what it cannot do.
3. **A stop on raised level track.** The viaduct leaves a gap for the stop's length, the
   stop pack is told the height of its rails over the ground in its brief and builds its own
   legs, and the ground is cleared as for any stop. Trains, signals and blocks treat it as any stop.
4. **Bigger scenery.** A generated plant is a pack of its own, stood by the scene's `packs`
   list as third-party `prop` packs are now, with `moving`, `smoke` and `vents` like a
   scene's props. **My call** on budgets, to be confirmed by measuring: 40 thousand
   triangles a plant pack, 250 thousand for all of them together, and chimneys by cost
   rather than a count of six (a figure set after measuring what one costs).
5. **Scatter in any kind of country.** `on: "<kind>"` for whatever `terrain.countries` names,
   so the works' ground (`kind: "works"`: cinders and ash, stock heaps, scrap) is done the
   way the dry country is. `dry` keeps looking exactly as it does.
6. **A scene says how big its land is** (`terrain.sizeM`, as a grown world already does),
   and the 2,400 m rule in the instructions becomes "inside the land, 100 m from its edge".
7. **Choosing a world:** a "World" section in the settings panel listing the scene packs
   (a list in `src/`, **my call**: no directory listing over the network), the current one
   marked; choosing one reloads the page with `?scene=`. The choice is kept in local storage
   and a URL `?scene=` wins over it.
8. **The checks take a scene:** `node tools/check-layout.mjs [pack id]` and the same for signals.

## Packs to generate (briefs go to Astra as `AGENTS.md` says; the visual check is the agent's)

- `scene-steelworks`: layout, terrain, the small scenery (terraces, chapel, pub, allotments,
  walls, gas lamps, pipe bridge spans and trestles, quay wall, pylons, stock heaps, scrap,
  grimy trees) and all placement.
- Stops, each a pack: ore mine, coal mine, ore bunkers (raised), coal bunker (raised), power
  station coal stage, cast house, steel shop, mill loading bank, slag bank, wharf, workers'
  halt. The town station reuses an existing station pack unless it looks wrong there.
- Plant packs (engine change 4): blast furnaces with stoves and downcomers, coke ovens with
  quenching tower (steam by `smoke` or `vents`), steel shop, rolling mills, power station
  with cooling towers and chimneys, substation, gas holder.
- Wagons: ore hopper, coal hopper, torpedo ladle, coil wagon, bolster wagon with rails or slabs.
  Each wagon's load is a node of its own named `load` (builder check), always shown in this
  project, so a later project can show and hide it at a call without the packs being made again.
  Each gets a weight in whatever table `trailingT` in `src/main.js` reads.

A pipe bridge or any plant over a track keeps 6.0 m clear above the rails, as stops must now.

## How it is checked

- `node tools/check-layout.mjs scene-steelworks`: every end joined. The same for signals.
- A Node test compiles the layout and checks every service's stops can be reached one after
  another by a train of that service.
- Headless and in the browser: all the scene's trains for 8,000 simulated seconds, `clashes`
  0, and every service calling at every one of its stops at least twice.
- Stills, looked at, of every place named under Goals, in both track looks, and the map.
- Weight: the worst still's triangle count from `tools/shot.sh` no more than 2.5 million
  (Ashby's chase view is 1.8 million) and the load no more than half as long again as a
  grown world's here. If it cannot be met, say so and say what was cut.
- `npm run test:all`, and Ashby Vale's own checks and a still, unchanged.
- No agent can watch motion: the report says which things were seen in stills only.

## Left to the builder

- The exact layout (piece counts, where each junction is, how many blocks), provided the
  plan above can be recognised in it and every flow in the table runs.
- Names, the look of every building, colours, how many of each small thing.
- How many trains by default (**my call** as a start: eight and the crane) and their engines.
- Whether the district has an engine shed (`yard`); it may if it fits without trouble.
- The order of work, except: the layout with plain stand-in stops and all trains running
  comes before any plant is generated, so the railway is proved first.

## Later projects (not this one; listed so room is left)

1. Plenty of shunters: several yards and pilots, works engines the player can follow.
2. Fire: slag tipping, iron pouring, hoppers that empty, glow, flares, dusk and night.
3. Raised track across a river; embankments.
4. Electric locomotives under wires (**user**). Nothing is designed for it now; the 6.0 m
   clear over every track is the only allowance.
