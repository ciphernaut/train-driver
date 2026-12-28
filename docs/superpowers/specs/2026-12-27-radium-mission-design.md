# The first mission: fuelling Radium Queen

2026-12-27. Status: awaiting the user's approval. Third of three designs; it is built on the
other two (`2026-12-27-narrow-gauge-design.md`, `2026-12-27-engine-cards-design.md`).

## Why

The user: "I think ive come up with the first game mission." Until now the game is watching and
driving; one engine, Brass Halcyon, has to be found. The user wants a second, Radium Queen, to
need "a few things done before it can be driven", so that exploring the country has something to
find and work out. They want no instructions: "folk exploring the map freely should get curious
about things".

## The mission in one paragraph

Radium Queen stands dark in a cavern under an abandoned atomic power station, without fuel. Ore
for her lies deep in an abandoned mine whose air kills, so no engine that makes smoke or fumes
may go in. Brass Halcyon, which burns nothing, explores the mine and drives its old dynamo, which
lights it. The flask wagon the ore must travel in is hidden behind Halcyon and has to be fetched. A
compressed-air engine stands dead at the mine and must be charged by a steam engine drawn up
beside it. It then takes a flask wagon through the mine's maze to the ore cavern, where the
wagon is loaded. Outside, another engine takes the wagon to a mad alchemist's lab, where it is
left five minutes to be refined. The refined load is carried across the country to the Queen. An
accident on that last leg ends in a mushroom cloud.

## Goals

1. Every step above works in Thornfield Main Line, in that order, each learned from the world
   and the cards alone.
2. Five things, once done, stay done: the mine lit, the wagon brought to the mine, the air
   engine charged, a batch refined, the Queen fuelled.
3. Two ways to fail, both ending the world and starting it again with everything earned kept:
   foul air in the mine (quiet), and the mushroom (loud).
4. At the end Radium Queen is the player's, drives out of her cavern, and lives on shed.
5. The other two worlds, and their baselines, are unchanged.

## Not goals

- A list of objectives, markers, arrows, a progress bar, or any prompt to do the next thing.
- A deadline, a score, a limited tank (the user dropped the range limit: "we can make it
  unlimited range after the first charge").
- A smaller explorer than Halcyon (raised by the user and left open; see the narrow gauge
  design's risks).
- A second mission, or the mission in another world.
- Lasting harm from the mushroom: no fallout, no changed country after the restart.

## Anti-goals

- Anything that tells the player the answer. A clue is a thing in the scene or a fact on a card.
- A step that can be done by flying the camera there. Steps are done with a train.
- A way to lose what has been earned.

## Approaches

How the mission's rules are held:

1. **Written into the scene, run by one small rule engine.** The scene's layout names the places
   (the canary, the loading spot, the lab bay, the hoist) and what each needs; a pure module
   holds the four kept facts and decides, from what trains are where, what happens. The drawing
   code only shows what the module says. Tested in Node like the driving laws.
2. **Written straight into `src/main.js`**, as finding an engine is today. Quickest for one
   mission; the second mission starts from nothing, and it cannot be tested without a browser.
3. **A general scripting language for missions in scene packs.** Most freedom; far more than one
   mission can justify, and hard to check.

Chosen: **1** (my pick; the user left the how to me). The user wants more missions
(`memory/missions-and-upgrades.md`), and the steps here are few kinds: a train of a certain sort
at a place, at rest or passing. Those kinds are worth building once.

## What is kept, and starting again

Kept in the browser beside `found` (the player's settings), and forgotten by Amnesia:

| Fact | Set when | Cleared when |
|---|---|---|
| mine lit | Brass Halcyon drives the dynamo in the ore cavern | never |
| wagon at the mine | the flask wagon is first set down on the exchange siding | never |
| air engine charged | its first charge is complete | never |
| batch refined | the five minutes are up | the mushroom; or the Queen is fuelled |
| Queen fuelled | the flask is hoisted into her | never |

and "seen", for the cards (the cards design).

- A failure reloads the world as "Start again" does. Nothing kept is lost, except that the
  mushroom clears "batch refined".
- The flask wagon has three resting places at a start: where it was hidden, at Garrow Foundry,
  until it has been brought to the mine; then empty on the mine's exchange siding; or, if a
  batch is refined, loaded and green in the lab's bay. A load of ore on its way, and a batch
  half refined, are not kept.
- An address option says the kept facts for one visit, as `?found=` does, and nothing done on
  such a visit is kept: for checks and stills.

## The steps

### 0. Finding an engine (changed)

Today a hidden engine is found when the player's train **or the free camera** comes within 40 m.
The camera no longer counts: only a train the player is driving. (The user: Halcyon "should only
get unlocked with another vehicle (gladfly or any other) passes it".) The same for "seen".

### 1. Radium Queen, waiting

- She is taken off the shed and out of every list in every world until she is fuelled, for
  players old and new. (`?loco=train-loco-atomic` in the address still gives her, as the address
  always wins; the checks and baseline that use her go on working.)
- An abandoned atomic power station stands on a hillside (a new building pack: cracked stacks,
  dead windows, rust). A disused siding (`old` track) leaves the line and runs under it into a
  cavern with two roads side by side. She stands on one, dark: no glow, nothing turning.
- The player may drive in and look. She cannot be picked or moved. Coming on her with a train
  gives her card (seen), which reads "Burns: refined radium: none aboard" and carries the
  improvement seal. That is the mission's first clue.

### 2. The mine mouth, the canary and the air

- An abandoned mine in a hillside. A branch leaves the line (standard gauge), crosses a gauge
  changer, and becomes a four-rail **exchange siding** outside the mouth, with a second, standard
  road beside it. The four rails go in through the mouth to the **first cavern**.
- The first cavern is lit by a lamp, so from the line at dusk and after there is a warm light in
  the hillside, and by day a glow in the dark of the mouth. A canary sits in a cage there, alive
  and moving. (The user: "the area with the canary could be lit somehow, so the glow from the
  cave invites an explorer in"; "the canary should be in the first cavern".)
- Past the canary the standard rails run a few metres on to a buffer; the narrow rails go on to
  a **junction**, which can be seen from the cavern, and into the dark.
- **The rule:** when a train with any engine whose card class is smoke or fumes passes the
  canary, the bird drops, in plain view. A few metres on, with the junction in sight and before
  the buffer, the world stops: the picture dims over about three seconds, one line appears
  ("The air in here is not fit to breathe." or the like), and the world starts again. This is
  so every time, before and after the mine is lit.
- Beyond the first cavern the mine is black until it is lit: no daylight, whatever the hour. The
  free camera sees only black there.

### 3. Exploring

- An engine that burns nothing and fits the narrow rails may go on past the junction. The first
  the player has is Brass Halcyon, which changes to narrow gauge at the changer on the way in; its arc lamp is
  all the light there is.
- **The maze:** three or four junctions with ordinary point levers, wrong roads ending at buffers
  in worked-out galleries, one road reaching the **ore cavern**, where the ore glows amber in the
  rock. All narrow gauge, unsignalled, curves down to radius 36.
- **Halcyon lights the mine.** In the ore cavern stands the mine's old dynamo, with a marked
  spot on the rails beside it. When Brass Halcyon comes to rest there, its flywheel is put to
  the dynamo (seen: a shaft or belt takes up, the dynamo turns) and the lamps come on along
  every gallery, for good. The same current works the ore loader, which is dead until then.
  (The user: "I figured the halcyon would also be the one to help light up the mine maze in the
  first place"; and, 2026-12-28, of the dynamo: "yes it should be used to power the mine".) (The dynamo gives a reason the player can see: only Halcyon has a
  flywheel to drive it. So the air engine, even if charged first, can go in but can load
  nothing.)
- Switched to Auto anywhere in the mine, a train finds its way out to the exchange siding.

### 4. The air engine

- A new engine (pack by Astra), after Robert Hardie's compressed-air locomotive of 1897 for the
  Manhattan Elevated: what looks like a boiler is a cover over a bundle of steel air bottles, with
  a wooden cab behind (Douglas Self, "Compressed-Air Locomotives",
  http://www.douglas-self.com/MUSEUM/LOCOLOCO/airloco/airloco.htm, read 2026-12-27: 2,000 psi;
  the page is kept under `scratch/research/airloco/`). The real one had a small coal-fired water
  heater and a chimney; ours has **no fire and no chimney**, and is warmed by steam from outside,
  as the Baldwin on the same page was by hot water. It has a steam-driven air pump with a plain
  inlet on its side, and a pressure gauge that can be read from outside. Its own name and look;
  figures estimated and said to be so; a working front lamp, looked at after dark
  (`memory/night-driving-lights.md`).
- It stands dead on the narrow rails of the exchange siding. Coming on it gives its card (seen):
  burns nothing, driven by stored air, gives off cold air, gauge narrow, with the improvement
  seal. It cannot be picked.
- **Charging:** the player draws any engine with a boiler (the cards design's fact: the coal
  engines and Spindle) up on the road beside it and stops alongside. The pump starts (seen and
  heard), the gauge climbs for about twenty seconds, and it is charged, for good. If the steam
  engine leaves early, the gauge falls back.
- Charged, it is in the train list and can be driven. It never needs charging again.
- **It stays at the mine**, in this mission and after it. It is narrow gauge only, so the rails
  keep it between the exchange siding and the ore cavern, and left alone it goes back to the
  siding. (The user, 2026-12-27: "we could make reguaging it a mission later, leave it at the
  mines for now".)

### 5. The flask wagon and the ore

- A new wagon (pack by Astra): small, four-wheeled, heavy, lead-lined, gauge-changing. Its load
  shows as a glow: none when empty, **amber** for ore, **green** for refined (Radium Queen's own
  port green, `#14b84c`).
- It is hidden at Garrow Foundry, standing behind Brass Halcyon on the same dead-end road, so
  Halcyon has to be found and driven away before anything can reach it. (The user: "we could
  park the special wagon needed behind the halcyon in its starting location, that way it has to
  be found and moved out of the way first anyway".) Halcyon couples to nothing, so another
  engine fetches the wagon and takes it to the mine, where it changes to narrow gauge at the
  changer and is set down on the exchange siding. From then on it rests there when empty.
- The player's train can pick up a standing wagon and set one down on any plain track, not only
  in a yard: buffer up slowly and couple; set down where the train stands. (Today picking up
  works only in the shunting yard.)
- In the ore cavern a spot is marked on the ground. When the wagon comes to rest on it, a
  machine loads it by itself (about fifteen seconds, seen and heard) and the wagon glows amber.
  The machine works only once the mine is lit.
  (The user: "parks in a designated spot. it then gets loaded by some mechanation
  automatically".)
- The air engine brings it out and sets it down on the exchange siding. Another engine comes for
  it; on four-rail track the two gauges couple. Drawn away over the changer, the wagon's wheels
  go to standard. Carrying ore is safe: an accident with ore aboard is only an accident.

### 6. The lab

- A mad alchemist's lab (a new building pack by Astra): an eclectic medieval pile beside Hollin
  Mill, with a siding that runs into a lead-lined bay. Inside, to be seen through the open side:
  a fire, bellows, alembics and metalworking gear.
- Refining starts when the wagon, with ore, is at rest in the bay and uncoupled. It takes **five
  minutes of real time** while the game is running. There is no clock or bar. What the player
  sees and hears:

  | Time | The load's glow | The workshop |
  |---|---|---|
  | 0 to 2 min | amber, fading | fire up, bellows working, hammering, bubbling; loud |
  | 2 to 3.5 min | none | at its loudest |
  | 3.5 to 5 min | green, rising | dying down |
  | after | steady green | a low murmur, the fire banked |

- Taken away before the end, it is still ore, and the work starts from the beginning when it is
  brought back.
- Done, "batch refined" is kept: from now on a new start finds the wagon here, green.
- The sounds are synthesised like all the game's sound, fall off with distance, and are measured
  by the agent and judged by the user's ear.

### 7. The last leg and the mushroom

- With a green load the wagon is dangerous. If the train it is in is wrecked (the game's graver
  kind of derailment: over on its side), or is struck by or strikes another train, or the wagon
  standing alone is struck, the load goes off. A small derailment, where the train stays on its
  wheels and stops within a few metres, does not set it off; nor does rough driving. (The user,
  2026-12-27. The game already tells the two kinds apart; nothing new is judged.)
- `?accidents=off` makes the mushroom impossible, as it does every accident.
- **The auto-driver will not carry a green load:** with it coupled, the train is in the player's
  hands. (My call: the auto-driver never has an accident, so it would take the danger away.)
- **The mushroom:** a white flash, then a cloud that rises and can be seen from anywhere on the
  map, with a long synthesised roar; about ten seconds; then the world starts again. "Batch
  refined" is cleared, so the wagon is back at the mine, empty. (The user: "the player needs
  restart the game and return to the mine and recover more ore".)
- The lab and the station are far apart, and the way between crosses the main line and ends on
  the station's disused siding, which is rough and slow.

### 8. Fuelling

- In the Queen's cavern, a spot is marked on the road beside hers. When the wagon, green, comes
  to rest on it, a hoist lifts the flask across into her (about fifteen seconds).
- Her eight ports light green one after another, her governor begins to turn, and the cavern
  fills with her light.
- "Queen fuelled" is kept. A short note says she is the player's, in the words finding an engine
  uses today. She is in the train list at once and drives out; from the next start she lives on
  shed. Her card reads "refined radium" and "Fuelled" in place of the seal.
- The wagon stays in the game, empty at the mine at the next start, and so does the air engine. The lab will refine again if
  asked; a green load is always dangerous.

## Where things stand

Thornfield's country (3,200 m by 3,000 m) has a large hill in each corner, clear of the main
line. Proposed, to be fixed against the track when the work is planned:

- **The mine:** the corner hill at (1300, 1150), 240 m across the base radius and 60 m high, the
  biggest. The whole mine is level with its mouth, inside the hill.
- **The lab:** by Hollin Mill, at about (1345, 105). Mine to lab is short.
- **The atomic station and the Queen's cavern:** the opposite corner hill at (-1300, -1180),
  220 m and 48 m. Lab to station is the whole map.
- **Brass Halcyon** stays at Garrow Foundry.

All three places are on the map as ruins are now. The hidden engines and the wagon are on no map
or list until seen. New track is laid at odd headings (`memory/odd-angles.md`), with yard-tight
curves only off the running lines (`memory/tight-radii-in-yards.md`). Thornfield's village and
the first world's scenery in it are not moved (`memory/third-world.md`).

## What has to be made

- The rule engine and the kept facts (pure, tested).
- Mine drawing: rock-lined galleries, caverns bigger than a bore, darkness, lamps, the glow at
  the mouth. Today a tunnel is made wherever track passes under a hill, brick-lined and lit as
  the day is; none has points inside it.
- Picking up and setting down on plain track.
- Packs by Astra: the air engine, the flask wagon, the lab, the derelict atomic station; props:
  the canary and cage, the ore loader, the hoist, mine lamps, a timbered mine mouth.
- Sounds: the pump, the loader, the lab's three noises, the hoist, the mushroom.
- The dimming and the mushroom, each ending in a restart.
- Thornfield's new track (`generators/thornfield-line.mjs`) and the scene's new places.
- The two changes to old behaviour: finding needs a train; the Queen is locked.

## Order of work

1. **A spike, thrown away:** points on narrow track under a hill, black inside, lit by an
   engine's lamp and then by gallery lamps; a cavern. This is the least known part, and how the
   mine is drawn follows from it.
2. The rule engine and kept facts, with tests, driven with nothing drawn.
3. Track and places in Thornfield; picking up and setting down.
4. The packs, in parallel, each checked in stills as it comes.
5. The steps wired up in order, each checked by a script in the loaded game.
6. The two failures. The sounds. The changelog entry.

## Checking it

- Tests (Node) for the rule engine: each step from each state; both failures; what a restart
  keeps; that nothing is done by a camera.
- A script in the loaded game for each step (`tools/page-eval.sh`), starting from kept facts
  given in the address, and one that plays the whole mission through.
- `node tools/check-layout.mjs scene-thornfield`, `node tools/check-signals.mjs`,
  `node tools/run-world.mjs scene-thornfield` with the usual trains: no new clashes, and no
  timetabled train strays on to the new track.
- Stills, looked at, by day and after dark: the mouth from the line, the first cavern with the
  canary alive and dead, a dark gallery by Halcyon's lamp, the mine lit, the ore cavern, the
  exchange siding during charging, the lab at each stage, the station, the Queen dark and lit,
  the mushroom from near and from across the map.
- Stills are not motion: the bird dropping, wheels sliding, the hoist and the loader are watched
  by the user or said not to have been watched.
- Sounds rendered and measured; said to be measured, not heard.
- `PORT=8124 tools/baseline.sh check` passes: the first world is untouched.

## Left to the builder

- The form of the scene's mission entries and of the rule engine.
- The maze's plan, within three or four junctions and a hill 480 m across.
- Where each branch leaves the line.
- The air engine's driving law (a small piston engine with no fire will do) and its voice.
- How a wagon's load glow is told to its pack.
- Every length of time given as "about".
- The words of the two lines the player reads (the air; the Queen is yours).

## Standing on the other two designs

This is planned once the narrow gauge and the cards are approved, and reads three things from
them as settled: the class of what an engine gives off, whether it has a boiler, and which
vehicles change gauge.

## Open risks

- **Drawing the mine** is the largest unknown (the spike).
- **Five minutes** may feel long or short; it is one number.
- **The last leg may be too safe or too cruel.** Both are tuned by the track into the station,
  not by rules.
- **Halcyon's size** in the galleries (the narrow gauge design).
- A player who had Radium Queen loses her until the mission is done. The changelog must say so.
