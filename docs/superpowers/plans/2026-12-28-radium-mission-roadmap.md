# The first mission (fuelling Radium Queen): roadmap

2026-12-28. The split of `docs/superpowers/specs/2026-12-27-radium-mission-design.md` (approved; the
dynamo is confirmed: Brass Halcyon powers the mine) into ten plans that land one after another. Each
leaves the game working. Plan 1 is written in full: `2026-12-28-radium-mission-1.md`. Each later
plan is written in the writing-plans format when its turn comes, from its section here and from what
the plans before it found.

The mission stands on two other pieces of work:

- **Narrow gauge** (`docs/superpowers/specs/2026-12-27-narrow-gauge-design.md`): built, on this branch.
- **Engine cards** (`docs/superpowers/plans/2026-12-28-engine-cards.md`): planned separately and built
  before Plan 3 lands. The mission reads from it `engineFacts(id, state)` (the class of what an engine
  gives off, `boiler`, `gauge`), and calls its `markSeen(id)` and `setImprovement(id, 'can' | 'done')`.
  Plans 1 and 2 need none of it.

## Constraints on every plan

- Original work only. Nothing from any existing train game. Third-party assets are CC0, CC-BY or
  public domain and credited in `assets/CREDITS.md` in the same change; read `assets/SOURCING.md` first.
- **The player is told nothing.** No objective, marker, arrow, bar, clock or prompt. The only words
  the mission adds are two lines (the air; the Queen is yours) and the facts on cards. A clue is a
  thing in the scene or a fact on a card.
- **A step is done with a train**, never by a camera.
- **Nothing earned is ever lost**, except that the mushroom clears "batch refined".
- Ashby Vale and the steelworks do not change: `PORT=8124 tools/baseline.sh check` passes at the end
  of every task that changes `src/`. Its items are of the first world only: the steelworks, and
  Thornfield while no plan changes it, are held by comparing what `tools/run-world.mjs` prints for
  them before and after. A plan that changes Thornfield's line re-records only the Thornfield items,
  in a step of its own, after showing that every other item still passes.
- Logic that must be tested lives in a pure module (no three.js, no DOM): code in `src/main.js`
  cannot be tested in Node. Tests import `assert` from `'./assert.mjs'`.
- **Never run `npm test` or `node --test` uncapped** (`docs/agents/checking.md`, "A failing test must
  not take the machine with it"). One file: `systemd-run --user --scope -q -p MemoryMax=3G -p
  MemorySwapMax=0 timeout -s KILL 200 node --test-reporter=tap tests/<file>.test.mjs`.
- The auto-driver never reverses and takes no leg that ends in buffers. No plan may rest on it
  doing either: a move that needs one is a mover of its own (Plan 4).
- A generated pack is made by Astra (a Paseo agent on `codex/gpt-6.3-astra`) from
  `generators/INSTRUCTIONS.md`. The instructions are made complete for the pack first, in a task of
  their own, and the brief is a step of the plan. Never hand-edit a generated `model.glb`.
- A visual change is called working only after its stills have been opened and described. Stills
  are not motion: what has not been watched moving is said not to have been.
- Sound is rendered and measured (`tools/voice-render.sh`, `uv run tools/measure_voice.py`), and said
  to be measured, not heard. A new sound comes with switchable variants for the user to hear
  (`memory/sound-by-ear.md`).
- A new limit or unchecked thing goes into `docs/agents/known-gaps.md`, and a change the player
  would notice into `src/changelog.js` (one line, at most 70 letters), in the same commit.
  `AGENTS.md` stays under 30,000 bytes (it is 26,304).
- Commit locally at the end of each task. Never push. Python through `uv`. Scratch files under
  `scratch/`.

## What the code is like today, where it bears on the split

Each of these was read in the code on 2026-12-28. The design's wording does not hold against them
as it stands; the plan named puts it right.

| # | The design says | The code | Put right in |
|---|---|---|---|
| 1 | "Switched to Auto anywhere in the mine, a train finds its way out"; the air engine "left alone … goes back to the siding" | The auto-driver is always set forward (`src/main.js:473`, `train.dir = 1`) and takes no leg that ends in buffers, even one set by hand (`src/train.js:672`, `sw.dead` from `src/layout.js:261`). A mine is nothing but dead ends | Plan 4: a mover of its own, "the way out" |
| 2 | The mine is black; "its arc lamp is all the light there is" | The sun, the sky's light and the reflection map light a tunnel's inside as the hour has them (`src/sky.js:293-299`), and the head lamp's beam is on only after dark (`src/sky.js:165`, `this.dark > 0.08`) | Plan 1 |
| 3 | Junctions in the mine | Points under a hill are lined as two plain tunnels, each through the other's road (`src/tunnel.js:48-56`, `:66-72`); the pack contract forbids a hill over points (`generators/INSTRUCTIONS.md:903`), and Thornfield's generator refuses one (`generators/scene-thornfield.mjs:72`) | Plan 1 (the engine and the contract), Plan 4 (the generator) |
| 4 | "ordinary point levers" | A lever stands 2.7 m from the toe (`src/levers.js:29`); a narrow bore's wall is 2.25 m away. A lever is clicked through a hill from anywhere within 400 m (`src/levers.js:82-83`) | Plan 1 |
| 5 | The player watches from inside | Only the Head-on and Wheels views go into a bore (`src/cameras.js:325-331`); a camera is let stand to figures made for the standard bore (`src/cameras.js:243`) | Plan 1 |
| 6 | "buffer up slowly and couple" on any plain track | Coupling is a yard's (`src/main.js:448-449`: `'no yard here'`), and there the wagons stay trains of their own that are towed (`src/shunt.js`, `meet`). `Train.join` (`src/train.js:478`) couples at the tail only, and every part of the game takes `vehicles[0]` for the engine | Plan 2: at the tail only; sidings are laid to be backed into (Plan 4) |
| 7 | The wagon "hidden … behind Brass Halcyon on the same dead-end road" | Beyond the label `halcyon` are four `S16` and the buffers, 18.6 m (`generators/thornfield-line.mjs:167`); a layout's `standing` wagons are scenery that cannot be coupled (`src/main.js:361-371`) | Plan 7 |
| 8 | Found only by a train | The camera counts (`src/main.js:807`) | Plan 2 |
| 9 | The Queen "out of every list in every world" | The shed takes every `train-loco-*` (`src/main.js:339-353`); the panel lists them all (`src/main.js:592`) | Plan 10 |
| 10 | A narrow-only engine by Astra | Such a pack is refused (`generators/pack.mjs:322-324`; `generators/INSTRUCTIONS.md:197`); the loading gauge, 3.1 m by 4.6 m (`generators/INSTRUCTIONS.md:42`), is wider than the 4.5 m bore will pass on a curve | Plan 3 |
| 11 | "Mine to lab is short"; the way from lab to station "crosses the main line" | All three places lie outside the up line, which is the outermost and runs anticlockwise (`docs/agents/track.md:116-117`): the mine's hill is 518 m from it, the lab's site 119 m, the station's hill 432 m (measured by a probe in Node). By the up line, mine to lab is most of a lap, and nothing need cross anything | Plan 4: a mineral loop of its own from the lab to the mine |
| 12 | (nothing: the map is not mentioned) | The map draws every piece of track and lists every tunnel (`src/map.js:42`, `:79-86`): the maze would be given away | Plan 1 |
| 13 | The air engine "stands dead on the narrow rails of the exchange siding", and Halcyon goes in by it | One road cannot hold a dead engine and be the way in. And a stretch of narrow-only track is one section that holds one train (`docs/agents/known-gaps.md:452-459`): an engine standing on it locks the mine | Plan 4: the exchange siding is a four-rail dead end beside the way in; the air engine stands on it, facing its buffers |
| 14 | The load goes off if its train "is struck by or strikes another train" | Only a train passing a signal at danger comes off on meeting another, and the one struck is unharmed (`src/main.js:768-775`) | Plan 2 (meetings on plain track), Plan 9 (what follows) |
| 15 | Halcyon "burns nothing" | Its pack's description and model have "a small upright boiler with a thin copper chimney" (`generators/train-loco-gyro.mjs:11`, `:274-282`) | Plan 3, if the user agrees (question 1) |
| 16 | "a pure module holds the four kept facts" (line 59) | The design's own table has five (lines 74-80) | Plan 5: five |

### What commit 29ccdd7 changed, and where it is taken up

1. **All the narrow-only track of a stretch is one section that holds one train,** its points and both
   their roads included. So a mine holds one train at a time, and an engine left standing on narrow-only
   track keeps every other out of all of it. Taken up: the air engine never stands on narrow-only track
   when it is not driven: its place is the exchange siding, which is four-rail, facing the buffers (row
   13, decision 12, Plan 6 task 6). The mine has one mouth, so that two trains cannot be let in to
   stand facing each other (decision 21, Plan 4 task 4, and the pack contract in Plan 1 task 2). The
   wagon goes in as part of the air engine's train, never as a train of its own (Plan 7).
2. **A train backing under the player's hand gives up each block it has backed right through, asks
   for nothing ahead, and hands back what it had asked for. A standing train with its reverser
   forward still asks for 150 m ahead, points set towards a stretch included.** The auto-driver still
   never reverses and takes no dead-end leg. Taken up: "the way out" is a mover of its own, Plan 4
   task 8 (decision 14), and it must leave the train where it asks for nothing of the mine (decision
   22). Plan 1's driving test pins the first half: an engine backed out of the test mine holds
   nothing of it.
3. **Brass Halcyon's generator still describes and models a boiler and chimney,** though the pack's
   `wisp` outlet is gone. Taken up: Plan 3 task 9 and question 1 (recommended: remodel).

## Decisions made here

The design left these open, or the code forced them. One line each.

1. Ten plans. Plans 1 and 2 do not depend on each other. Plan 3 needs of Plan 1 only what its spike finds (the mine loading gauge), and engine cards. The three may be built side by side once the spike is done.
2. Plan 1 proves the underground on a new test scene, `scene-mine-test`, in no list of worlds. Nothing in the three worlds changes, so it has no changelog line.
3. A mine is said in the scene: `mine` on one of `terrain.hills`. Only a mine is dark; an ordinary tunnel stays lit as it is (Goal 5).
4. A mine is drawn as one hollow shape made from all its galleries, caverns and lever bays together, so a junction's chamber follows without a rule of its own (most likely; the spike confirms).
5. Mine lamps and the timbering are drawn by the engine, not made as props: they must follow the galleries. The canary and cage, the dynamo, the ore loader and the hoist are props by Astra.
6. Darkness goes by where the camera is: underground, the day's light is replaced and everything the game does after dark (beam, lamps, lit windows) comes on.
7. The map draws no gallery more than 25 m inside a mine until the mine is lit, and names a mine as a place, not as "Tunnel".
8. A lever underground can be thrown from inside the mine only (or with P from the train).
9. Coupling on plain track is at the tail only: the engine backs on to a wagon. Every siding the mission uses is laid to be backed into.
10. A wagon set down owns no block, but marks the pieces and the blocks it stands on: its section is at red to a train with its own driver, and a train the player drives is let in to fetch it. So wagons on a running line hold the timetable until they are fetched; the timetable never runs where the mission sets wagons down. (Fixed by Plan 2.)
11. Thornfield: one mineral loop leaves the up line by Hollin Mill and rejoins it on the north side. The lab's bay and the mine are on it. The mine yard is entered through a wye, so Halcyon goes in head first and a wagon is backed in.
12. The exchange siding is the straight four-rail road to buffers; the way into the mine leaves it by four-rail points; the standard road for the charging engine lies beside the exchange siding, 4.59 m off.
13. The station's siding joins the up line trailing, so the green load is backed in over the rough track and the Queen drives out head first.
14. "The way out" on Auto is a mover of its own. Every junction is trailing on the way out, so there is only one way. The air engine left alone uses it.
15. The Queen is locked in Plan 10, in the same commit that makes her fuellable. No player is without her for longer than the mission takes.
16. The five kept facts are one setting, `mission` (`lit,wagon,air,batch,queen`), and `?mission=` says them for a visit; it joins `?found=`, `?seen=` and `?improve=`, of which any one speaks for all.
17. The air engine: pack `train-loco-air`, name "Cold Comfort" (a proposal), narrow only, schema 1.6.0.
18. The Queen's cavern is a mine with no maze: its hill is marked `mine`, so it is dark until she is lit.
19. A dev option `?stand=<label>[,<alongM>]` stands the first train at a label, for stills and scripts (Plan 1).
20. A world restart is what "Start again" does today: `location.reload()` after `plainAddress` (`src/main.js:590`).
21. A mine has one mouth. All its narrow-only track is one section for one train; a second mouth would let two trains in to face each other until one backs.
22. The way out ends where the train asks for nothing of the mine: a narrow-only engine on the exchange siding facing its buffers; an engine that changes gauge out through the changer on to standard track, where the ordinary auto-driver has it again.
23. When the player takes another train, the one left is put on Auto with its reverser forward (`src/main.js:486`); left in the mine it goes out by the way out at once, so the mine is never held by a train nobody is driving.

## The spike, and what it decides

Plan 1 begins with a trial that is thrown away: the narrow test line with a hill over its narrow
points, black inside. Its code is never merged; its findings are committed
(`docs/superpowers/plans/2026-12-28-radium-mission-1-findings.md`). They decide:

| Finding | Decides in Plan 1 | Decides later |
|---|---|---|
| What a junction and a cavern need to be drawn (one hollow shape, or swept sections) | Tasks 3 and 4 | Plan 4: how close junctions may stand, how near two galleries may pass, the size of each cavern, how far inside the mouth the first cavern begins. Plan 4 again: the Queen's cavern with two roads |
| How the inside is made black, seen from inside and from outside, by day | Task 5 | Plan 5: the dimming of foul air uses the same path. Plan 9: the mushroom's flash. Plan 10: "the cavern fills with her light" |
| How many real lights a lit mine can have, and what a lamp looks like | Task 6 | Plan 4: how many lamps the maze gets. Plan 5: the lamps coming on. The tablet later |
| Where a lever can stand and be seen and thrown | Task 7 | Plan 4: the bays at each junction |
| Which views work in a gallery and a cavern | Task 8 | Plan 5: the bird must drop "in plain view" in the views a player will be in, and the restart comes "with the junction in sight" |
| The biggest vehicle that clears a radius-36 curve in the narrow bore | (recorded) | Plan 3: the mine loading gauge in the air engine's brief. Plan 7: the flask wagon's |
| How the mouth looks from 300 m by day and at dusk | Task 6 | Plan 4: which way the mouth faces, so that the glow is seen from the line |

What it found, for each later plan (2026-12-28):

- **Plan 2:** nothing in the spike bears on it.
- **Plan 3:** the mine loading gauge, square-topped, is 2.6 m wide by 3.4 m high (over the rails) by 7.5 m long, with the riding points 0.45 to 0.72 of its length apart. A narrower or rounded top may go higher: Brass Halcyon, 4.54 m, passes. *As built:* she clears the narrow bore on the radius-36 curve by 0.27 m (`tests/gauge.test.mjs`), but a lamp fitting in a narrow gallery ends 1.7 cm over her, so nothing taller than she is may go under the lamps.
- **Plan 4, the maze:** how close junctions may stand and how near two galleries may pass: not settled by the spike (Plan 1's contract asks for 1.2 m of rock between two roads, or one room). A bay is a round of 1.6 m at 2.7 m from the track, drawn out 4 m back from the toe (*as built:* `MINE.bay` 1.6 m half-width at the lever, which is 2.7 m out and 1 m behind the toe, narrowing to 0.6 m 4 m further back, 5 m behind the toe; the points' lamp stands in a bay too, the lever's or the other). A cavern 20 m long, 8 m to each side and 10 m high was seen and is good; one may be as wide to each side as 1.2 times the hill's height over the track there, less 4.6 m, with 4 m of hill over its roof (both from the figures only; the contract says so, and the test line's caverns, 26 m by 7 m by 9 m and 34 m by 9 m by 11 m, were built and seen). The Queen's cavern with two roads: not settled by the spike.
- **Plan 4, the light:** a lamp every 22 m of gallery, however many that makes: four real lights go to the nearest, and one weak one to the nearest junction (*as built:* the four go to lamps within 120 m, 60 strong; the ore's light is 20 dark and 180 lit, or its cavern's walls are not read; the weak one, 8, goes to the bulb over the nearest lever). The first cavern begins within 25 m of the mouth, so that no curtain stands before its lamp. The mouth's axis points to within 8 degrees of the piece of line the glow is to be seen from.
- **Plan 5:** in a mine eight views stand on the track 9 m ahead of the train looking back at it, Rear lookout 9 m behind its tail, and Cab keeps its own (as do Free and Walking: built so), so only the cab looks on ahead of the engine: the bird must drop where those views see it. A look given to the drawing makes a mine wholly black, so foul air can be dimmed the same way (not tried). A smoking engine's puffs never go darker than 0.3 and would show grey in a black mine: for this plan, which owns the canary and brings the first smoking engine in, to put right; and smoke rises through the rock (as built, `src/smoke.js` knows nothing of mines). Coming out engine first, Chase and Rear lookout jump to the hillside for a few seconds (`docs/agents/known-gaps.md`).
- **Plan 6:** the loading gauge and the views as above; nothing else.
- **Plan 7:** the flask wagon, the same loading gauge: 2.6 m by 3.4 m by 7.5 m.
- **Plan 8:** nothing in the spike bears on it.
- **Plan 9:** the mushroom's flash: not settled by the spike.
- **Plan 10:** her light in the cavern: not settled by the spike. Four more real lights cost 8% to 18% of a frame's drawing on this machine; a tablet was not measured. *As built:* 1.5 ms a frame at `j2` with the four, 1.3 ms without; 1.6 and 1.4 ms with the light over the levers as a fifth.

---

## Plan 1: Under the hill

**Goal:** The engine can draw a mine: galleries, junction chambers and caverns under a hill marked
`mine`, black by day until lit, with lamps, levers that can be reached and cameras that go in.

**When it has landed, the player can:** nothing new in the three worlds. At
`?scene=scene-mine-test` a mine can be driven into with Brass Halcyon: a lit first cavern, two
junctions, two dead ends, an ore cavern, all by the arc lamp; `?lit=1` lights it.

**Needs:** nothing.

**Tasks:**
1. *The spike (thrown away).* The narrow test line's points under a hill; eleven questions answered with stills and numbers; the plan below amended from the answers.
2. *A mine in the scene, and a line to try it on.* `mine` on a hill, `ground.mineAt`, the contract, `scene-mine-test`, `?stand=`.
3. *The shape of a mine.* `src/mine.js` (pure): galleries, caverns, bays, the hollow as one field, mouths, how deep a place is.
4. *Drawing the mine.* `src/mine-look.js`: the rock, the floor, the timbering; `src/tunnel.js` leaves a mine's lining to it.
5. *Black underground.* The day's light replaced by where the camera is; the beam by day; the mouth seen from outside and from inside.
6. *Lamps, and lighting the mine.* Fittings along the galleries, the first cavern's lamp that is always on, the ore's glow, four real lights that follow the camera, `?lit=1`.
7. *Levers.* A bay each side of every toe underground; thrown only from inside.
8. *Cameras.* Every follow view but Cab and Rear lookout goes in ahead of the train; the free camera keeps to the hollow.
9. *The map.* A mine is a named place; galleries are not drawn until lit.
10. *The whole thing checked.* Suite, baseline, the notes, the known gaps.

**What landed** (2026-12-29, `radium-mission-1`, 3bd4fd5 to the notes): all ten tasks, the mine as the goal says, at `?scene=scene-mine-test` only; driven in by script, seen in stills. **What did not:** a mine's own sound, smoke kept out of the rock, a rule for speed boards underground; nothing watched moving or driven by hand (`docs/agents/known-gaps.md`, "Left for the mine").

**Owns:** mine drawing (rock-lined galleries, caverns bigger than a bore, darkness, lamps, the glow
at the mouth); black beyond the first cavern until lit, whatever the hour, for the free camera too;
the arc lamp lighting the way by day; point levers that work underground; the mine lamps and the
timbered mouth (drawn, not props); nothing on the map that gives the maze away.

**Risky or unknown:** everything the spike is for. A mine's lights cost every frame on every
material: measured in the spike. The hollow as one shape is untried.

**Must be learnt first:** nothing.

## Plan 2: Wagons on plain track

**Goal:** The player's train can back on to a standing wagon anywhere on plain track and couple it,
and set down its last wagons where it stands; and a hidden engine is found only by a train.

**When it has landed, the player can:** pick up and set down wagons outside Sedgeby yard; and no
longer find Brass Halcyon by flying a camera to it.

**Needs:** nothing: not Plan 1, and not engine cards. (The test it makes for "found by a train" is the one Plans 6 and 10 give to engine cards' `markSeen`; nothing calls `markSeen` before Plan 6.)

**Tasks** (as in `docs/superpowers/plans/2026-12-28-radium-mission-2.md`; put right on 2026-12-28, when that plan was amended):
1. *The rules, pure.* `src/couple.js`: who may couple to whom (a pack's `couples`, rails of a gauge each can run on under the place they meet), what a meeting at each speed is (couple, jolt, accident), where wagons may be set down, and what finds a hidden thing.
2. *Wagons that stand on plain track.* `src/wagons.js`: the cuts and the marks they leave on pieces and blocks; the coupling test line. This comes before picking up: there is otherwise nothing to pick up.
3. *What the signals make of them, and a layout's own.* A section with wagons in it is red to a train with its own driver; a driven train is let in, and nothing holds its speed: how it arrives is for the meeting to judge. A layout's `standing` wagons become real ones; an entry may be hidden until come upon, as `find` hides an engine.
4. *Picking up.* `Train.join` from the desk and the Y key outside a yard, at the tail (settled by the user on 2026-12-29: question 3); what a meeting with standing wagons does.
5. *Setting down.* `Train.split` anywhere but on points, a changer, a crossing or a turntable; the cut stays where it is and can be picked up again.
6. *The edge of the yard: the hand-over.* A yard's wagons set down on the line are the line's; taken back into an empty siding they are the yard's again.
7. *The edge of the yard: what is in tow, the engine shed and the desk.* With this the player has it in the three worlds.
8. *Trains that meet trains.* After a signal passed at danger, faster than 4 m/s: off the rails for both, the small kind of derailment (a train whose accidents are off, as the breakdown crane's are, stays on), told to whoever asks (the rules, later); slower, buffers meet. `?accidents=off` holds. A hard hit in a yard puts the yard's wagons off too, which settles the one failing case of `tools/check-alone.sh`.
9. *Finding needs a train.* The camera no longer counts; the same test for "seen". `tools/card-checks/collection.js`, which found its engine by the camera, finds it by a train.
10. *Checked:* scripts in the page couple, haul through points and over the changer, set down, and work the yard's edge; notes; changelog.

**Owns:** Step 0 (finding, and "seen", need a train); Step 5's picking up and setting down on any
plain track; that the two gauges couple on four-rail track; the meetings that Step 7 later judges.

**Risky or unknown:** a cut that changes gauge behind an engine that does not (`Train.join` already
lays the route again when the tail has no rails for it, `src/train.js:484`). What a set-down wagon
does to the timetable on a running line (it stops it: decision 10). (The tail-only rule is
settled: question 3.)

**Must be learnt first:** nothing.

## Plan 3: The air engine

**Goal:** A narrow-only pack can be made and run, and the compressed-air engine exists: its pack,
its driving law, its voice, its card.

**When it has landed, the player can:** nothing in the three worlds (it has no rails there, and it
is on no list). On the mine test line it can be driven.

**Needs:** Plan 1's finding of the mine loading gauge. Engine cards (the `card` facts in the roster).

**Tasks:**
1. *The narrow-only contract.* Schema 1.6.0: `gaugesM: [0.861]`, built at narrow gauge; `generators/pack.mjs` (`gaugeSliders`, `checkWheelsets`) and the instructions; the mine loading gauge.
2. *The driving law.* A row `air` in `src/drive.js`'s table: a small piston engine with no fire, that pulls nothing until charged and never runs down after; the states its gauge and pump read.
3. *The voice.* Beats of cold air and no fire: variants to hear; measured.
4. *The instructions made complete for it,* and the brief: Hardie's engine of 1897 as the kin (the page kept under `scratch/research/airloco/`), no fire, no chimney, the pump and its inlet, the gauge read from outside, a front lamp; our own name and look.
5. *Astra makes `train-loco-air`.* Structural checks are Astra's.
6. *The roster and the card.* Figures estimated and said to be; `card` facts (burns nothing, driven by stored air, gives off cold air, class none, narrow); its improvement ("Charged with air").
7. *Kept off what it cannot be on.* The shed (`spares: 'all'`), the panel's list of engines, the stand-in engine outside any catch.
8. *Looked at:* stills by day and after dark, the lamp lit; its portrait; on the test line, driven in and out.
9. *Brass Halcyon's roof,* if the user agrees (question 1): the boiler and chimney give way to a spring barrel and winding gear; generator changed and re-run by Astra; its stills and portrait made again.

**Owns:** Step 4's engine (the pack, no fire and no chimney, the pump and inlet, the gauge, the
lamp, the name, the estimated figures); the air engine's law and voice (left to the builder).

**Risky or unknown:** Astra's time. Whether an engine with a cab fits a 4.5 m bore and still looks
like an engine. The voice of a thing nobody has measured (figures from published accounts only).

**Must be learnt first:** the loading gauge, from the spike.

## Plan 4: Thornfield's new track

**Goal:** Thornfield has the mineral loop, the mine with its yard and maze, the lab's bay and the
station's siding and cavern, and a train on Auto in the mine comes out by itself.

**When it has landed, the player can:** find an abandoned mine in the north-east hill with a warm
light in its mouth, take Halcyon in by its lamp and explore the maze to the ore cavern; and find a
disused siding running into a dark cavern under the south-west hill. Nothing happens at either yet.

**Needs:** Plan 1.

**Tasks:**
1. *Where it all lies.* A committed probe fixes each junction, the mouth, the yard and the cavern against the rivers, woods, hills and sites, and against each other.
2. *The mineral loop.* Off the up line north of Hollin Mill, round outside it, back on the north side; closed as the foundry line is (`exact`).
3. *The mine yard.* The wye; the changer; the exchange siding to buffers; the charging road beside it; and four-rail track for a train's length between the changer and the exchange siding's points, so that a narrow-only engine backed out of the mine can clear the points and run forward on to the siding.
4. *The mine.* One mouth (the mine is one section for one train), facing the line; the first cavern; the standard rails' end; the junction in sight; the maze of three or four junctions, each wrong road to buffers; the ore cavern. Labels for every place the mission will name (`canary`, `dynamo`, `loading`, `exchange`).
5. *The lab's bay.* A siding off the loop to a dead end, its toe on the mine side.
6. *The station's siding.* `old` track trailing off the up line at the south-west corner, into the hill, two roads in a cavern. Labels `queen` and `hoist`.
7. *The generator's rules.* A hill marked `mine` may stand over points; the places on the map as ruins are; hedges and woods give way.
8. *The way out.* `src/wayout.js` (pure: the moves, from where a train is and what it is) and its mover. On Auto in a mine a train is taken out by the only way there is, backing where it must (it went in head first, and every road ends in buffers). A narrow-only engine backs out past the exchange siding's points, the points are thrown, and it runs forward to stand facing the siding's buffers. An engine that changes gauge is taken out through the changer and round the wye to standard track, facing away, and the ordinary auto-driver has it from there. Either way it ends asking for nothing of the mine: a standing train with its reverser forward asks for 150 m ahead, points set towards the mine included, and would hold all of it. Tests in Node on the mine test line: from the ore cavern and from each dead end, with each kind of engine, the mine's block has no owner at the end.
9. *Checked:* `check-layout`, `check-signals`, `run-world` (1,200 s, the usual trains: no new clash, none strays on to the new track); Thornfield's baseline items re-recorded on purpose, all others pass.
10. *Looked at:* the mouth from the line by day and at dusk, a gallery by the lamp, each cavern; notes; changelog.

**Owns:** Step 2's track (branch, changer, exchange siding, second road, the four rails in, the
buffer past the canary, the junction in sight); Step 3's maze and ore cavern; the way out on Auto;
Step 1's siding and cavern with two roads; the lab's siding; where things stand, at odd headings,
with nothing of the village moved; the mine and the station on the map.

**Risky or unknown:** the way out is a second driver beside the auto-driver, and must not fight it
or the signals (a backing move through points it throws itself, past a train that may be standing
in the yard). The line's solver (`closed`, `exact`) with two more junctions on the up
line. Signals near the new junctions. Whether a mouth 300 m from the line can be seen from it.
The last leg's danger is tuned here, by the siding's length and curves.

**Must be learnt first:** from Plan 1, how close junctions and galleries may stand, cavern sizes,
the lamp count.

## Plan 5: The mission's rules: the canary and the dynamo

**Goal:** The mission's rules are written in the scene and run by one pure module, with what is
kept; and the first two are in the game: foul air, and Halcyon lighting the mine.

**When it has landed, the player can:** take a steam engine into the first cavern, see the bird
drop, and be put back at the start; take Halcyon to the dynamo and light the mine for good.

**Needs:** Plans 1 and 4; engine cards.

**Tasks:**
1. *The form.* The scene's `mission`: its places (a label and a reach) and its rules. The kinds: an engine of a class passes a place; a vehicle comes to rest on a spot; an engine with a fact stands beside a place; a wagon stands uncoupled in a place; an accident with a load aboard.
2. *The rule engine.* `src/mission.js` (pure): from what trains are where, and how long, what happens. Tests for each kind, and that a camera does nothing.
3. *What is kept.* The setting `mission`; `?mission=`; Amnesia; that nothing done on a visit that names its facts is kept.
4. *Starting again.* One way to end the world: the picture dims, one line, the reload.
5. *The canary and cage* (a prop by Astra, with a part that drops), and the brief.
6. *Foul air.* The bird drops as an engine of class smoke or fumes passes; a few metres on the world dims over three seconds. Every time, lit or not.
7. *The dynamo* (a prop by Astra, with a shaft that turns), and the marked spot.
8. *Halcyon lights the mine.* At rest on the spot, an engine with a flywheel: the shaft takes up, the lamps come on, "mine lit" is kept. An engine without one does nothing.
9. *Checked:* a script in the page for each rule from each kept state; stills of the bird alive and dead, the mine lit; notes; changelog.

**Owns:** the rule engine and its form; the five kept facts and where they are kept; the address
option; Amnesia; a failure as a restart that loses nothing; the canary; the rule of the air and its
line; the dynamo and the lamps for good; that only Halcyon can drive it; the anti-goals.

**Risky or unknown:** the form of the rules is the thing every later plan writes in: it is fixed
here with all eight steps written out, though only two are wired. The bird "in plain view" depends
on the view.

**Must be learnt first:** from Plan 1, which views a player is in underground. From Plan 4, the labels.

## Plan 6: The air engine at the mine

**Goal:** The air engine stands dead on the exchange siding, is charged once by a steam engine
beside it, and is then the player's, at the mine.

**When it has landed, the player can:** come on the air engine and get its card with the seal;
draw a steam engine up beside it, hear the pump and watch the gauge; drive it into the mine.

**Needs:** Plans 3, 4 and 5; engine cards.

**Tasks:**
1. *Standing dead.* A layout places it on the exchange siding, facing the buffers; on no list and no map.
2. *Seen.* A train coming on it marks it seen and puts the seal on its card.
3. *The pump's sound,* with variants; measured.
4. *Charging.* An engine with a boiler at rest alongside: the pump starts, the gauge climbs for twenty seconds; it falls back if the engine leaves.
5. *Charged.* Kept; in the train list; the card's earned line.
6. *It stays at the mine.* Not driven, it goes home to the exchange siding by the way out, and stands facing the buffers.
7. *Checked:* a script in the page (charge interrupted, charge finished, a start with it charged); stills of the siding during charging; notes; changelog.

**Owns:** Step 4 but for the pack: standing dead, the card seen, charging, charged for good and
with no limit after, staying at the mine and going back to the siding.

**Risky or unknown:** "alongside" on two roads 4.59 m apart needs a measure that a player can meet
without being told. An engine that goes home by itself must never lock the mine against Halcyon.
Nor Halcyon against it: the mine is one section for one train, so Halcyon left at the dynamo, or
standing outside the mouth facing in with its reverser forward (it asks for 150 m ahead), holds
all of it, and the air engine waits at the mouth with nothing to say why. Task 7's script must
show the air engine let in after Halcyon has lit the mine and been left there (the way out takes
Halcyon off, decision 23), and what the desk shows while it waits.
An engine hidden or standing dead holds the section it stands in: a train the player drives towards it
is held at a red signal that names it, before it is found (known gap, Plan 2). Either it can be come
within 40 m of from a road beside it, or it must not hold its section.

**Must be learnt first:** from Plan 4, the way out as built.

## Plan 7: The flask wagon and the ore

**Goal:** The flask wagon is hidden behind Halcyon, is brought to the mine, and is loaded with ore
in the ore cavern once the mine is lit.

**When it has landed, the player can:** find the wagon at Garrow Foundry once Halcyon is out of
the way, take it to the mine, take it in behind the air engine, see it loaded and glowing amber,
and bring it out.

**Needs:** Plans 2, 5 and 6.

**Tasks:**
1. *The instructions made complete for it:* a wagon that changes gauge, and how a load's glow is told to a pack (`glows` that follow a state the rules set).
2. *Astra makes `train-wagon-flask`.*
3. *Hidden at Garrow Foundry.* Behind Halcyon on siding B, on no list; the siding lengthened if 18.6 m will not hold both.
4. *Its resting places.* At the foundry until "wagon at the mine"; from then on empty on the exchange siding.
5. *The ore loader* (a prop by Astra) and its sound, with variants; measured.
6. *Loading.* At rest on the marked spot, the mine lit: fifteen seconds, then amber. Dead while the mine is dark.
7. *Checked:* a script in the page from each kept state; stills; notes; changelog.

**Owns:** Step 5 but for coupling itself: the wagon, its glow, its hiding place, the fetching, its
resting places at the foundry and at the mine, the loader and the spot; that the loader is dead
until the mine is lit.

**Risky or unknown:** a wagon and an engine hidden on one short road. A glow that the rules set,
on a vehicle, is new to the pack contract.

**Must be learnt first:** from Plan 2, how a hidden wagon is said in a layout.

## Plan 8: The alchemist's lab

**Goal:** The lab stands by Hollin Mill and refines a wagon of ore left in its bay, in five
minutes of play.

**When it has landed, the player can:** leave the ore in the bay, hear the workshop work and die
down, and come back to a green load.

**Needs:** Plans 5 and 7.

**Tasks:**
1. *The instructions and the brief:* a building built round a siding (`onLine`), open on one side, with a fire, bellows, alembics.
2. *Astra makes `plant-alchemist-lab`.*
3. *It stands on the bay,* is on the map, and is looked at by day and after dark.
4. *Refining, in the rules.* Starts when the wagon with ore is at rest in the bay and uncoupled; five minutes while the game runs; taken away early it is ore still and starts again.
5. *What is seen.* The glow: amber fading, none, green rising, steady green.
6. *What is heard.* Three noises (fire and bellows, hammering, bubbling), loud, loudest, dying to a murmur; variants; measured.
7. *Kept.* "Batch refined"; a start with it finds the wagon in the bay, green.
8. *Checked:* a script in the page with the clock run on; stills at each stage; notes; changelog.

**Owns:** Step 6; the wagon's third resting place; that half a batch is not kept.

**Risky or unknown:** five minutes may feel long or short: one number. The lab's site is 119 m
from the line beside a mill 72 m by 94 m.

**Must be learnt first:** nothing new.

## Plan 9: The green load, the mushroom, and the atomic station

**Goal:** A green load is dangerous, and the derelict atomic station stands over the cavern.

**When it has landed, the player can:** wreck a train with the green load and see the mushroom
from anywhere; and find the station.

**Needs:** Plans 2, 5 and 8.

**Tasks:**
1. *The instructions and the brief:* the station, built round the siding.
2. *Astra makes `plant-atomic-station`;* it stands on the map as a ruin; looked at.
3. *The danger, in the rules.* A wreck, a meeting with another train, the wagon struck standing: each with green aboard. Not a small derailment, not ore, not with `?accidents=off`.
4. *The auto-driver will not carry it.* With green coupled the train is in the player's hands.
5. *The mushroom.* A white flash, a cloud that rises and is seen from across the map, ten seconds.
6. *Its roar,* with variants; measured.
7. *Afterwards.* The world starts again; "batch refined" is cleared; the wagon is at the mine, empty; nothing else has changed.
8. *Checked:* a script in the page for each way and each way that must not; stills from near and from across the map; notes; changelog.

**Owns:** Step 7; the station's building; no lasting harm.

**Risky or unknown:** a cloud seen from 3 km through the haze (`scene.fog` ends at 1,700 m). Engines off
an engine shed have no accidents (`accidents: false`, `src/yard.js`): at Thornfield one that hits
something at speed comes to no harm, so a judgement that waits for an accident would miss it.

**Must be learnt first:** from Plan 2, how a meeting is told.

## Plan 10: Radium Queen waiting, and fuelled

**Goal:** Radium Queen stands dark in her cavern, locked for everyone, until the green load is
hoisted into her; then she is the player's.

**When it has landed, the player can:** do the whole mission.

**Needs:** every plan before it.

**Tasks:**
1. *Locked.* Off the shed and out of every list in every world until fuelled; `?loco=train-loco-atomic` still gives her.
2. *Waiting.* She stands on her road, dark, nothing turning; she cannot be picked or moved.
3. *Seen.* Coming on her with a train gives her card: "refined radium: none aboard", and the seal.
4. *The hoist* (a prop by Astra) and its sound, with variants; measured.
5. *Fuelling.* The wagon, green, at rest on the spot: the hoist, fifteen seconds; the ports light one after another; the governor turns.
6. *Hers.* "Queen fuelled" kept and "batch refined" cleared; the note; in the train list at once; on shed from the next start; the card.
7. *The changelog* says that she is locked until fuelled.
8. *The whole mission played through* by a script in the page, from nothing kept to the Queen on shed; and from each kept state.
9. *The last checks:* suite, baseline, stills of her dark and lit, the notes.

**Owns:** Steps 1 and 8 but for the track and the station; Goals 1, 4 and 5.

**Risky or unknown:** every list an engine can appear in must be found. The baseline uses her. Waiting
in her cavern she holds her section, and the red signal before it names her before she is found (as Plan 6).

**Must be learnt first:** nothing new.

---

## Questions only the user can answer

Work goes on by the recommendation unless the user says otherwise.

1. **Brass Halcyon has a boiler and a chimney on its roof, and the mission says it burns nothing.**
   Recommended: have it remodelled (Plan 3, task 9): a spring barrel and winding gear in place of
   the boiler, and nothing standing above the roof but the flywheel's lantern. Renaming the part in
   words alone leaves a chimney on the one engine the player must work out is clean.
2. **The air engine's name.** Recommended: "Cold Comfort".
3. **Coupling at the tail only**, so a wagon is always backed on to and backed in. **Settled
   by the user on 2026-12-29:** it stays, and the mine gets a turning loop instead of coupling at either
   end (`docs/superpowers/specs/2026-12-29-mine-loops-design.md`). Coupling at the front would have meant
   rebuilding how a train knows its engine.
4. **Is the Queen to be locked for players who have her today?** The design says so and that the
   changelog must say it. Recommended: yes, and only in the same change that makes her fuellable
   (Plan 10).
5. **Should ordinary tunnels go dark too?** Recommended: no. Only a mine is dark; the other worlds
   do not change.
6. **The mineral loop:** new track about 1.6 km long outside the up line on the east side, with
   two new junctions on the up line. Recommended: yes. Without it "mine to lab" is most of a lap.

---

## Every requirement, and the plan that owns it

"Design" gives the section of `2026-12-27-radium-mission-design.md`. A constraint that every plan
must keep is owned by the plan that proves it last.

| # | Requirement | Design | Plan |
|---|---|---|---|
| 1 | Every step works in Thornfield, in order, learned from the world and the cards alone | Goal 1 | 10 |
| 2 | "Mine lit" stays done | Goal 2; What is kept | 5 |
| 3 | "Wagon at the mine" stays done | Goal 2; What is kept | 7 |
| 4 | "Air engine charged" stays done | Goal 2; What is kept | 6 |
| 5 | "Batch refined" is kept when the five minutes are up | Goal 2; What is kept | 8 |
| 6 | "Batch refined" is cleared by the mushroom | What is kept | 9 |
| 7 | "Batch refined" is cleared when the Queen is fuelled | What is kept | 10 |
| 8 | "Queen fuelled" stays done | Goal 2; What is kept | 10 |
| 9 | Foul air ends the world quietly and starts it again, everything kept | Goal 3 | 5 |
| 10 | The mushroom ends the world loudly and starts it again, everything else kept | Goal 3 | 9 |
| 11 | At the end the Queen is the player's, drives out, lives on shed | Goal 4 | 10 |
| 12 | The other two worlds and their baselines are unchanged | Goal 5 | 10 (held by every plan's baseline check) |
| 13 | No list of objectives, marker, arrow, bar or prompt | Not goals | 5 |
| 14 | No deadline, score or limited tank: unlimited range after the first charge | Not goals | 6 |
| 15 | No smaller explorer than Halcyon: the mine is built to its size | Not goals | 4 |
| 16 | No second mission, and none in another world | Not goals | 5 |
| 17 | No lasting harm from the mushroom | Not goals | 9 |
| 18 | Nothing tells the player the answer | Anti-goals | 5 |
| 19 | No step can be done by flying a camera there | Anti-goals | 5 |
| 20 | No way to lose what has been earned | Anti-goals | 5 |
| 21 | Rules written into the scene, run by one small pure rule engine, tested in Node | Approaches | 5 |
| 22 | Kept in the browser beside `found` | What is kept | 5 |
| 23 | Amnesia forgets all of it | What is kept | 5 |
| 24 | A failure reloads the world as "Start again" does | What is kept | 5 |
| 25 | The wagon rests hidden at Garrow Foundry until brought to the mine | What is kept | 7 |
| 26 | Then it rests empty on the exchange siding | What is kept | 7 |
| 27 | With a batch refined it rests loaded and green in the lab's bay | What is kept | 8 |
| 28 | Ore on its way is not kept | What is kept | 7 |
| 29 | A batch half refined is not kept | What is kept | 8 |
| 30 | An address option says the kept facts for one visit, and nothing done on it is kept | What is kept | 5 |
| 31 | A hidden engine is found only by a train the player drives | Step 0 | 2 |
| 32 | The same for "seen" | Step 0 | 2 |
| 33 | The Queen is off the shed and every list in every world until fuelled | Step 1 | 10 |
| 34 | `?loco=train-loco-atomic` still gives her; checks and baseline go on working | Step 1 | 10 |
| 35 | An abandoned atomic power station (a new building pack) | Step 1 | 9 |
| 36 | A disused siding (`old`) under it into a cavern with two roads | Step 1 | 4 |
| 37 | She stands on one, dark: no glow, nothing turning | Step 1 | 10 |
| 38 | The player may drive in and look; she cannot be picked or moved | Step 1 | 10 |
| 39 | Coming on her with a train gives her card, "none aboard", and the seal | Step 1 | 10 |
| 40 | A standard branch, a changer, a four-rail exchange siding outside the mouth, a second standard road beside it | Step 2 | 4 |
| 41 | The four rails go in through the mouth to the first cavern | Step 2 | 4 |
| 42 | The first cavern is lit by a lamp: a warm light in the hillside at dusk, a glow in the mouth by day | Step 2 | 4 (the lamp itself: 1) |
| 43 | A canary in a cage there, alive and moving | Step 2 | 5 |
| 44 | Past the canary the standard rails end at a buffer; the narrow go on to a junction in sight | Step 2 | 4 |
| 45 | An engine of class smoke or fumes passes the canary: the bird drops, in plain view | Step 2 | 5 |
| 46 | A few metres on: the picture dims over three seconds, one line, the world starts again; every time | Step 2 | 5 |
| 47 | Beyond the first cavern the mine is black until lit, whatever the hour; the free camera sees only black | Step 2 | 1 |
| 48 | An engine that burns nothing and fits the narrow rails goes on; Halcyon changes gauge on the way in | Step 3 | 4 |
| 49 | Its arc lamp is all the light there is | Step 3 | 1 |
| 50 | The maze: three or four junctions, wrong roads to buffers, one road to the ore cavern; narrow, unsignalled, curves to radius 36 | Step 3 | 4 |
| 51 | Ordinary point levers in the maze | Step 3 | 1 |
| 52 | The ore glows amber in the rock | Step 3 | 4 (the glow itself: 1) |
| 53 | The dynamo, with a marked spot beside it | Step 3 | 5 |
| 54 | Halcyon at rest there: the shaft takes up, the lamps come on along every gallery, for good | Step 3 | 5 |
| 55 | The same current works the ore loader, dead until then | Step 3 | 7 |
| 56 | Only Halcyon can drive the dynamo | Step 3 | 5 |
| 57 | On Auto anywhere in the mine, a train finds its way out to the exchange siding | Step 3 | 4 |
| 58 | The air engine's pack: after Hardie, no fire, no chimney, pump and inlet, gauge read from outside | Step 4 | 3 |
| 59 | Its own name and look; figures estimated and said to be; a working front lamp looked at after dark | Step 4 | 3 |
| 60 | It stands dead on the narrow rails of the exchange siding | Step 4 | 6 |
| 61 | Coming on it gives its card with the seal; it cannot be picked | Step 4 | 6 |
| 62 | Charging: an engine with a boiler alongside; pump seen and heard; twenty seconds; falls back if it leaves | Step 4 | 6 |
| 63 | Charged, it is in the train list and never needs charging again | Step 4 | 6 |
| 64 | It stays at the mine, and left alone goes back to the siding | Step 4 | 6 |
| 65 | The flask wagon's pack: small, four-wheeled, heavy, lead-lined, changes gauge | Step 5 | 7 |
| 66 | Its load shows as a glow: none, amber, green (`#14b84c`) | Step 5 | 7 |
| 67 | Hidden behind Halcyon on the same dead-end road | Step 5 | 7 |
| 68 | Another engine fetches it; it changes gauge at the changer and is set down on the exchange siding | Step 5 | 7 |
| 69 | Pick up a standing wagon and set one down on any plain track | Step 5 | 2 |
| 70 | A marked spot in the ore cavern; at rest on it the wagon is loaded in fifteen seconds, seen and heard, and glows amber | Step 5 | 7 |
| 71 | The air engine brings it out; on four-rail track the two gauges couple; over the changer its wheels go to standard | Step 5 | 7 (the coupling: 2) |
| 72 | Carrying ore is safe | Step 5 | 9 |
| 73 | The lab: a building pack beside Hollin Mill, open on one side, fire, bellows, alembics | Step 6 | 8 |
| 74 | A siding that runs into its bay | Step 6 | 4 |
| 75 | Refining starts with the wagon, with ore, at rest in the bay and uncoupled | Step 6 | 8 |
| 76 | Five minutes of real time while the game runs; no clock or bar | Step 6 | 8 |
| 77 | The glow and the workshop at each stage (the table) | Step 6 | 8 |
| 78 | Taken away early it is still ore, and starts again from the beginning | Step 6 | 8 |
| 79 | The lab's sounds synthesised, falling off with distance, measured | Step 6 | 8 |
| 80 | A green load goes off if its train is wrecked, struck or strikes another, or the wagon is struck standing | Step 7 | 9 |
| 81 | Not by a small derailment or rough driving | Step 7 | 9 |
| 82 | `?accidents=off` makes it impossible | Step 7 | 9 |
| 83 | The auto-driver will not carry a green load | Step 7 | 9 |
| 84 | The mushroom: flash, a cloud seen from anywhere, a long roar, ten seconds, then the world starts again | Step 7 | 9 |
| 85 | Afterwards the wagon is back at the mine, empty | Step 7 | 9 |
| 86 | Lab and station far apart; the last of the way is the station's rough, slow siding | Step 7 | 4 |
| 87 | A marked spot on the road beside hers; the hoist lifts the flask across in fifteen seconds | Step 8 | 10 |
| 88 | Her eight ports light one after another, the governor turns, the cavern fills with her light | Step 8 | 10 |
| 89 | A short note in the words finding uses; in the train list at once; on shed from the next start | Step 8 | 10 |
| 90 | Her card reads "refined radium" and "Fuelled" | Step 8 | 10 |
| 91 | The wagon and the air engine stay in the game; the lab refines again; green is always dangerous | Step 8 | 10 |
| 92 | The mine in the corner hill at (1300, 1150), level with its mouth | Where things stand | 4 |
| 93 | The lab by Hollin Mill; mine to lab short | Where things stand | 4 |
| 94 | The station and cavern in the hill at (-1300, -1180); lab to station the whole map | Where things stand | 4 |
| 95 | Halcyon stays at Garrow Foundry | Where things stand | 7 |
| 96 | The mine and the station on the map as ruins are | Where things stand | 4 |
| 97 | The lab on the map | Where things stand | 8 |
| 98 | The air engine on no map or list until seen | Where things stand | 6 |
| 99 | The wagon on no map or list until seen | Where things stand | 7 |
| 100 | The Queen on no map or list until seen | Where things stand | 10 |
| 101 | New track at odd headings; tight curves only off the running lines | Where things stand | 4 |
| 102 | Thornfield's village and the first world's scenery in it are not moved | Where things stand | 4 |
| 103 | Mine drawing: rock-lined galleries, caverns, darkness, lamps, the glow at the mouth | What has to be made | 1 |
| 104 | Props: the canary and cage | What has to be made | 5 |
| 105 | Props: the ore loader | What has to be made | 7 |
| 106 | Props: the hoist | What has to be made | 10 |
| 107 | Mine lamps and a timbered mine mouth (drawn by the engine: decision 5) | What has to be made | 1 |
| 108 | Sound: the pump | What has to be made | 6 |
| 109 | Sound: the loader | What has to be made | 7 |
| 110 | Sound: the hoist | What has to be made | 10 |
| 111 | Sound: the mushroom | What has to be made | 9 |
| 112 | The dimming, ending in a restart | What has to be made | 5 |
| 113 | A spike, thrown away, first | Order of work | 1 |
| 114 | Tests in Node for the rule engine: each step from each state, both failures, what a restart keeps, nothing by a camera | Checking it | 5 (each later plan adds its own step's) |
| 115 | A script in the loaded game for each step, from kept facts in the address | Checking it | the plan that owns the step |
| 116 | One script that plays the whole mission through | Checking it | 10 |
| 117 | `check-layout`, `check-signals`, `run-world`: no new clash, no timetabled train on the new track | Checking it | 4 |
| 118 | Stills by day and after dark of each thing, opened and described | Checking it | the plan that owns the thing |
| 119 | What has not been watched moving is said not to have been | Checking it | 10 (held by every plan) |
| 120 | Sounds rendered and measured; said to be measured, not heard | Checking it | the plan that owns the sound |
| 121 | The form of the scene's mission entries and of the rule engine | Left to the builder | 5 |
| 122 | The maze's plan | Left to the builder | 4 |
| 123 | Where each branch leaves the line | Left to the builder | 4 |
| 124 | The air engine's driving law and its voice | Left to the builder | 3 |
| 125 | How a wagon's load glow is told to its pack | Left to the builder | 7 |
| 126 | Every time given as "about" | Left to the builder | the plan that owns the step (5: three seconds; 6: twenty; 7: fifteen; 9: ten; 10: fifteen) |
| 127 | The words of the line about the air | Left to the builder | 5 |
| 128 | The words that say the Queen is the player's | Left to the builder | 10 |
| 129 | Five minutes may feel long or short: one number | Open risks | 8 |
| 130 | The last leg tuned by the track into the station | Open risks | 4 |
| 131 | Halcyon's size in the galleries | Open risks | 1 (the spike measures it) |
| 132 | The changelog says that a player who had the Queen loses her until the mission is done | Open risks | 10 |
| 133 | A changelog line when a part lands | (the task) | each of 2, 4, 5, 6, 7, 8, 9, 10; 1 and 3 change nothing a player sees |
