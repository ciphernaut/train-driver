# Engines
Moved from AGENTS.md on 2026-12-26. Read this before working on engines, drives, voices, sound and the roster.

Every locomotive pack has an entry in `src/roster.js`: an invented name, the real class its
figures come from, and power, tractive effort, top speed and weight. Say in a comment which
figures are published and which are estimates, and look published ones up rather than guess.
The entry needs `card` too: what the engine's collectable card says (type, line, what it burns, how
it is driven, what it gives off, its gauge; see the comment at the top of `src/roster.js`), read
through `engineFacts`. `tests/collection.test.mjs` compares its gauge with the pack's.
The laws of driving live in `src/drive.js`: `pistonPull` is the law as it always was (effort at
low speed, then power over speed, fading at top speed, shared by the weight of the whole train)
and what the auto-driver always drives by, whatever a roster entry says. A `drive` in a roster
entry names another law for the player's hand (so far `prop`, `turbine`, `atomic` and `gyro`); a drive the engine
does not know falls back to the piston law. The `turbine` law (`src/drive.js`, `TURBINE`) is
weak from rest, at full force from half speed, with steam three seconds behind the regulator
(`steam`, a stored state: shut the regulator and it falls away, rather than cutting at once) and
a small reverse turbine of its own. The `atomic` law is the piston law times the pile's heat
(`pile`, a stored state rising twelve seconds and falling twenty behind the regulator); its
control rods (`rods`, not stored) follow the regulator a second behind (see `machine` in
`src/drive.js`). Stored pull is dropped at once when the train changes hands
or the reverser moves: the stored state falls to the incoming regulator (`dropStored` in
`src/drive.js`, called at the top of `Train.update`); every unit of dropped pile then vents up
through the dome for half a second plus two seconds (`ventS` on the train), overlapping losses
keeping the later expiry. The pile also lifts the safety valves while it outruns the regulator
by more than 0.3 (`atomicSafety` in `src/drive.js`, its timing kept on `Train` outside the
machine as `_safety`, exposed as `pileLift`): by hand strictly that excess alone at once, even
braking; under the auto-driver only with the brake clear both before and after `_drive`, and
then for at least one second of simulation time from the opening, never restarted while open
and cleared on a change of hand or a wreck; the excess is `pile > target + 0.3 + LIFT_EPS`
with the named constant `LIFT_EPS = 1e-9` against binary rounding. Three named pile modes
(`AUTO_PILE_MODE` in `src/drive.js`) select both the pile's target (`atomicPileTarget`) and
`atomicSafety`'s opening rule: `'b'` is the release policy above (ordinary `machineThrottle`
target, brake guard, one-second minimum); `'a'` keeps the ordinary target and opens by the hand's
plain rule (no brake guard or minimum); `'c'` has the pile follow speed over top speed alone
throughout, including braking, and opens by the same plain excess rule (in traffic it stays
silent because the pile follows, not because opening is forbidden). `Train` passes no mode, so
the constant decides; only an engine with the atomic drive
works out a pile safety at all. Under the auto-driver, how the pile behaves is a provisional
choice the user has still to confirm: `AUTO_PILE_MODE = 'b'` in `src/drive.js` keeps the
ordinary `machineThrottle` target and lets a pile lift begin only with the brake off (both brake readings zero); once begun it stays
open for at least one second, under braking too. Measured on the merged line (2026-12-26) in the
deterministic 3,000 s traffic runs of `tests/atomic.test.mjs` (default line, two trains, seeded
as `runWorld`): the Queen's pile lifted 8 times in passenger service for 69.00 s (2.30% share;
lengths 11.25 s once and 8.25 s seven times; peak pile 0.978243; median cruising pile 0.338448;
over the fins' 0.6 for 1,203.25 s), union 7.16% (44 starts), against her ordinary boiler's 36
lifts for 145.80 s (4.86%); running light her pile lifted 2 times for 26.70 s (0.89%; both
13.35 s, starting 756.55 s and 2,232.45 s; peak 0.993929; median cruising 0.274958; over fins
1,218.45 s), union 4.40% (28 starts), against the boiler's 26 lifts for 105.30 s (3.51%). The
Ashby Belle control's boiler lifted 36 times for 145.80 s (4.86%) passenger and 25 times for
101.25 s (3.375%) light. No completed automatic pile lift was shorter than 1 s, every one began
with both brake readings zero, and the Queen's pile-lift share is far below her boiler's; the
ordinary boiler's lifts are independent of the pile's. A wreck clears `ventS`, `pileLift` and the timer in the same call (`safetyOpen` is then
whatever the ordinary boiler's `blowing` is: a wreck does not stop a boiler blowing off) and a handover on a wreck vents nothing. The dome is open (`safetyOpen`) for
ordinary boiler blowing, live pile lift or a vent, each independent: the boiler's old pressure
latch stays its own. Under the auto-driver the machine follows the regulator that would
hold the speed, not the one shown (`machineThrottle` in `src/drive.js`): the shown throttle is
dv / (push·dt), 0 at a steady speed, so without the rule a driven machine idles while cruising. An entry may set `tipsAt` (default 1): the sideways acceleration
that derails is times it. The player changes the figures on
the back of the engine's card (G, or the collection; "Turn over"): a change reaches every train of
that engine at once, running or on shed, and is kept in the browser's local storage per pack. Overdrive (O)
multiplies power by 2.5, effort by 1.4 and top speed by 1.7 while the player is driving, which is
how a train gets fast enough to derail. Add a roster entry in the same change as a new
locomotive pack; without one it runs on middling defaults and is called "Engine". The engine
card (G) names the engine's drive beside its figures, and its sliders' ranges reach down to a
trolley's (1 t, 20 kW, 1 kN). A train pack may say it does not couple (`couples: false`): it
runs alone, whatever the URL asks to be put behind it, and the yard will neither couple wagons
to it nor book it a visit.

An engine's voice comes from the catalogue in `voices/`: measurements of real engines, each
part (exhaust, whistle, hiss) saying which recording it was measured from. A roster entry's
`kinId` and `facts` (cylinders, where they are, driving-wheel diameter, gauge, engine units:
looked up, not guessed) decide it. An entry for the engine's own class wins; otherwise each part
comes from the nearest entry (same number of cylinders first, then nearest driving wheels), a
borrowed exhaust retuned by the ratio of driving wheels and a borrowed whistle shifted up to 3%;
if the nearest has drivers more than 40% different, or the engine has no facts, that part is the
plain voice `sound.js` always had. `voice: '<entry id>'` on a roster entry pins one (for the
parts that entry has; a pinned whistle is not shifted). A whistle can also be worked out from
the published size of a real one, with no recording (`calculated` in an entry): the Copper
Kestrel has the Milwaukee Road 6-chime that way. The rhythm
is always the engine's own: four beats to a turn for two cylinders, six for three, and a
Garratt's two units each beating for itself. Above 4 beats a second the beats of a turn become
unequal in strength and spacing (`gallop` in `src/voices.js`, whole from 8 a second): identical
beats that fast blur into noise. The pattern is invented and was chosen by the user's ear, as
was the level of the wheel rumble (`wheelRumble`); see `memory/sound-by-ear.md` before changing
either. The engine card says whose voice it is. Adding an
entry (see `voices/README.md`) changes the matches by itself; `node tools/check-voices.mjs`
shows them. If `src/voices.js` and `voices/README.md` disagree, fix both in the same change.

An engine with a drive also has a continuous voice (`drone` in `src/voices.js`: one per drive,
each with named variants the player picks between) layered under its pitched one: tones and noise
that follow the machine rather than the wheels, with the Doppler shift. `droneNow(plan, machine,
safetyOpen = false)` reads every state in `STATES` from `src/drive.js` (clamped 0..1 if finite, 0
if missing or NaN), derives `thrust` from `revs` as ever, looks up the chosen variant's
definition in `DRONES[drive].variants[plan.variant]` and passes it and `safetyOpen` to the drive's
`levels`; a missing machine silences every layer.
The turbine's is five layers (gear whine and blade tone by road speed, fan roar and hum by the
draught, a rush by the steam), its rods knocking dully below 32 km/h, in the mix only; `whine`
is the default only until the user chooses. The atomic drive's is the pile hum (`DRONES.atomic`,
label `pile hum`, `beats: true`, default `mid`; variants `mid` 110/113 Hz with figures
1/0.85/1.6, `pulse` 55/58 Hz 1/0.85/1.6, `hum` 68/73 Hz 0.75/1/1.6), two fixed tone layers with
harmonics 1, 0.5, 0.3 and 0.2 and one 1,200 Hz Q 0.65 bandpass valve roar, no rod knock: tone RMS
is `plan.level × share × (0.2 + 0.8 × pile)` (20% cold floor, 60% at half pile), while the valve
noise is its full share only while `safetyOpen`, zero shut and independent of pile. The panel's
Sounds list chooses a variant (its own place in the panel, kept in local storage), and
`?try=<drive>:<variant>`
tries one for the session without saving it; the variant played is `droneVariant(drive,
voiceChoice(drive))`. `DEFAULTS` has `voiceProp: 'putter'`, `voiceTurbine: 'whine'` and
`voiceAtomic: 'pulse'`; the derived stored key is `voiceAtomic`, and an unknown or inherited
variant name resolves to the default. The default `mid` is the user's choice by ear
(2026-12-26, on a laptop over the LAN): the first three hums (`pulse`, a `low` at 43/47 Hz and
`bell`) could not be perceived there, the same throb an octave up could. The user kept `mid`,
`pulse` and `bell`, which is now called `hum`; `low` was dropped (see `docs/agents/known-gaps.md`). `?try=` is shared with the whistle listening test
(`src/sound.js`): an entry without a colon is a whistle id, one with a colon a drive's variant. A
wheelset drawn on tyres (`"tyres": true` in its manifest) hums softly
instead of the rumble and makes no knock at the rail joints.

The atomic engine's voice stands on two independent sources: the invented synthesised pile hum,
and the ordinary catalogue match for its piston-side parts (a borrowed exhaust retuned by the
wheel ratio and a borrowed whistle shifted up to 3%; 1,800 mm two cylinders takes GWR 2251 No.
3205's 192 Hz band at 168 Hz). For a beat-bearing plan (`voice.drone.beats === true`),
`exhaustBursts` applies an invented, unmeasured condenser muffle after either ordinary recipe,
measured or plain and after its normalisation: frequency × 0.8 and gain × 0.35, with attack,
decay and Q unchanged (the 168 Hz band plays at 134.4 Hz). Other drives' beats, plan layers and
exact old behaviour are unchanged; with an empty catalogue or `?voices=off` the hum plays and
the beats are plain muffled beats. `src/sound.js` passes `train.safetyOpen` to `droneNow`, so
the valve roar follows the same decision as the smoke; a wreck still silences the whole drone
and an exhaust solo mutes it. A beat-bearing drone's card line is handled separately in
`voiceLine(voice, { off })`: matched it reads `Voice: pile hum, synthesised ("pulse"). Muffled
beats from GWR 2251 class No. 3205.`; with no entry, `... Plain muffled beats.`; with
`?voices=off`, `... Plain muffled beats (?voices=off).` and no measured attribution. The
attribution is derived from `voice.from.exhaust`, and another measured part from a different
entry is named separately. Non-beating drone lines and the non-drive plain-off line are
unchanged. `src/main.js` passes the explicit catalogue status. `tools/check-voices.mjs` prints
a beat-bearing drone's synthesised label without "measured from no machine" and keeps the
separate catalogue rows. `tools/voice-render.sh`'s `BLOW=1` sends `&blow=1` to
`tools/voice-test.html`, which sets `safetyOpen` on the driven stand-in for that render without
adding a `Math.random` call before the voices are fitted.

Radium Queen (`train-loco-atomic`, `generators/train-loco-atomic.mjs`, schema 1.6.0) is the
atomic 6-8-6: an invented engine and name with no `kinId` or voice pin, but `facts` of her own
(`6-8-6`, one unit, two outside cylinders, 1,800 mm drivers, 1,435 mm gauge) so the nearest
catalogue entry gives her piston-side voice. The figures are from the 1954 University of Utah
X-12 proposal as reported by two secondary accounts (Atomic Skies, "To Peoria by Atom", and Ron
Miller, Gizmodo, "The Days of Atomic Locomotives in America", read 2026-12-26): 7,000 hp normal
(5,219.9 kW, rounded to 5,220) and 720,000 lb combined (326.5865 t, the nearest card step
326.5 t); starting effort 400 kN is estimated, and top speed 150 km/h and 23 m over buffers
for the 27.6 m table are rigged for play. Her pack is 23 m over the ends, 3.042 m wide, 4.533 m
high as built (control rods raised reach 4.566 m, still under the 4.6 m brief), 67,400
triangles, 5 materials, about 4.3 MB. Ten wheelsets in descending Z (`wheelset_1..10`: 0.46 m
for the three-axle `prow` and `cab` trucks, 0.9 m for the four drivers), four rods all on
`wheelset_5` (0.9 m, exactly `facts.driverMm / 2000`, the render page's radius), moving parts
`control_rods` (slide y, by `rods`, 0.6 m) and `governor` (spin y, by `pile`, 120 a minute),
only two outlets (`safety` at [0, 4.18, -1.58], `wisp` at [1.31, 3.38, 5.1]) and nine glows:
`port_1`..`port_8` each its own direct root child and cloned material, colour `#14b84c` with a
0.9 m halo, four a side, plus `fins` (`#902411`, `above` 0.6, no halo). The generator measures
the swept clearance on eight traversals: 0.176 m minimum on both R144 (needs ≥ 0.15 m) and R104
(needs ≥ 0.05 m). `tests/atomic.test.mjs` compares the real manifest and GLB through
`buildPackVehicle` and exercises the assembly for the 60 s loaded window (control rods 0.379 m
at 1 s full demand, hot ports and fins by pile); the traffic runs use the pack and
`engineFor('train-loco-atomic')` from the start and match the plan's windows.

Her figures' standing: 7,000 hp normal output and 720,000 lb combined are published secondary
accounts of the 1954 University of Utah X-12 proposal (Atomic Skies; Ron Miller, Gizmodo; read
2026-12-26; the original feasibility report was not verified), converted and rounded to 5,220 kW
and 326.5 t; the 400 kN starting effort is estimated; the 150 km/h service speed and 23 m over
buffers are rigged for play (the proposal's 160 ft would overhang the 27.6 m table); the engine,
name and appearance are invented, with no X-12 attribution. The pile rises twelve seconds and
falls twenty; the control rods follow the same effective regulator one second behind both ways.
By hand a 60 s full-regulator run shut off without brake still pulls as the pile falls: in the
scripted browser run pile was 0.773553, 0.602444, 0.365401, 0.299165 and 0.134423 at +5, +10,
+20, +24 and +40 s while speed rose 107.183, 110.669, 114.659, 115.496 and 116.345 km/h; pile
lift lasted 23.90 s (60.05–83.95 s, inside 23.8–24.05 s), off at +24 s, and the ordinary boiler
lifted again at +38.30 s (inside 38.2–38.4 s) and was still blowing at +40 s. Under full brake
from the same 60 s run she stopped 33.75 s later at s 1404.1849 m and held exact for 10 s; shut
off early, especially a light engine or before a yard (see `docs/agents/known-gaps.md`). Changing hands at speed
with the incoming desk shut dumps the pile (0.5 + 2 s of vent per unit dropped): scripted at
54 km/h, manual→auto dropped 0.917915 to 0.001501 with vent 2.335830 s and auto→manual dropped
0.918256 to 0 with vent 2.336513 s, each with a safety jet. Heated 36 s at full brake (pile
0.950213), then shut, reversed and released the brake in one frame, s and speed stayed exactly
unchanged, pile dropped to 0, vent was 2.400426 s with a jet then silence by 5 s, and opening
in reverse moved 1.180 m backwards in 5 s. The auto traffic table, overdrive wrecks (89.80 s at
s 2820.17 m on R160R fast; 89.75 s at s 2817.36 m on R144R held main), engine card/voices UI
and measured sound are recorded in `docs/agents/known-gaps.md` and `docs/agents/checking.md`. Nothing here was driven by hand
or heard by an agent: the fifteen Task 9 stills were seen by the orchestrator, the driving,
traffic and UI checks were scripted in Node or headless Chrome, and the sound was measured, not
heard.

## The gyroscope car and the rail explorers

The `gyro` law (`GYRO` and `gyroPull` in `src/drive.js`; Brass Halcyon, `train-loco-gyro`;
invented, the user's choice 2026-12-27) is the piston law times the regulator times
`floor + (1 - floor) × spin`. `spin` (a machine state, not stored: it starts at 1 and no change
of hands drops it) is the flywheel: the regulator runs it down towards `1 - 0.85 × regulator`
over 16 s, a shut regulator lets its boiler wind it up over 25 s, and the brake at more than 1 m/s
winds it over 5 s (the row's `seconds` is a function, the only one; `stepMachine` is given the
brake for it). Its voice is `DRONES.gyro` (label `gyroscope`; variants `whirr` 420 Hz, the
default until the user chooses, `sing` 640 Hz, `deep` 230 Hz): the wheel's note and a ring
2.76 times above it, both falling to 35% with the wheel, and wind. The user heard all three on 2026-12-27 and found
them overwhelming: the whole voice now stands at half a drone's usual level (`gain: 0.5`, read
by `dronePlan`) and at 0.3 of that while nothing is asked of it, rising with the draught as the
regulator opens. That change has not been heard or measured.

A rail explorer is an engine whose roster entry gives `oldTrack` (how many times the limit of
disused track it stands: `oldTip` in `src/limits.js`; `docs/agents/track.md`, "Disused track").
Gadfly and Brass Halcyon both have 3, and their cards say "Rail explorer". `steady: true`
(Halcyon) makes its rocking on disused track 0.3 of the usual.

Every new engine has at least one driving lamp and seats for people later
(`memory/night-driving-lights.md` and "Driving lamps and seats" in `generators/INSTRUCTIONS.md`).
Brass Halcyon's `lamps` list (schema 1.6.0) names one carbon arc with a 0.322 m lens.
`src/train.js` reads the list or a legacy `headlamp` into `userData.lampSpec`, warning once
and skipping faulty entries. The engine does nothing with `seats` yet.

Brass Halcyon changes gauge (its pack's `gaugesM`, 2026-12-28): four wheels on two axles, 3.4 m apart,
that slide in at a changer, and four sprung guide wheels, 0.16 m clear of the rail top, that move in
with them on arms along two cross shafts at each end. Its body is as wide on narrow track as on
standard (2.93 m). By the auto-driver it goes no further than the end of the road it is on, as any
train does: back over a changer it is driven, or turned.

A vehicle that changes gauge is built as `generators/INSTRUCTIONS.md`, "Wheels that change gauge", says
(schema 1.5.0); how it runs is in `docs/agents/track.md`, "Gauge".

## Driving lamps on engines

Surveyed from the front and three-quarters, then checked on straight track at 22:00 from
three-quarters and the desk. The kinds describe the game lighting. Where the model leaves
the source open, the choice follows the design and the period of its roster counterpart.

| Engine | Forward lamps | Kind | Reason |
|---|---|---|---|
| Radium Queen (`train-loco-atomic`) | 1 above the prow | arc | The large brass projector suits the Victorian scientific romance behind the atomic design. |
| Millbrook Mammoth (`train-loco-garratt`) | 1 above the water tank, 2 above the buffers | electric | The hooded headlight and matching pair suit a 1927 heavy freight engine. All three ride the `front engine` truck. |
| Ashby Belle (`train-loco-pacific`) | 1 above the smokebox door, 2 above the buffers | electric above, oil below | The high lamp suits a 1926 express engine. The generator identifies the lower pair as oil lanterns. |
| Gadfly (`train-loco-prop`) | 1 on the fixed spindle ahead of the propeller | electric | A compact bulb fits the hub of this 1931 petrol trolley. |
| Cinder (`train-loco-saddle`) | 2 on the front footplate | oil | The small works shunter carries a pair of capped oil lanterns. |
| Copper Kestrel (`train-loco-steampunk`) | 2 flanking the pointed nose | arc | The broad brass projectors suit the steampunk express. |
| Spindle (`train-loco-turbine`) | 2 above the buffers | oil | The generator specifies oil lanterns even on this 1935 turbine design. The grille houses a fan. |
| Old Samson (`train-crane-steam`) | 0 | — | No lamp on the deck or jib. |
| Brass Halcyon (`train-loco-gyro`) | 1 on the glazed nose | arc | The inspection saloon was designed with a carbon arc in a brass drum. |
| Red Marten (`train-loco-soviet`) | 1 high on the smokebox door | electric | The hooded lamp suits the 1932 Soviet IS used for this fictional engine’s figures. The lower fittings connect to pipes. |
| Brindle (`train-loco-works-tank`) | 0 | — | The brass centre on the smokebox door is the fastening. The front footplate is bare. |
| Harrow Vale (`train-br01`) | 1 high on the smokebox door, 2 above the buffer beam | electric | The three matching bulbs suit a 1926 Class 01 express Pacific. Their centres and widths come from the emission mesh, with depth at the front of each round bulb. |
| Transit train 01 (`train-cc0-transit-01`) | 1 above the windscreen | sealed | The forward LED on this stylised cab suits a modern unit. The lights on the desk and the rear LED face elsewhere. |
| Placeholder tank engine (`train-placeholder`) | 0 | — | The procedural model has a plain black smokebox and a bare front beam. The gold dome is on top of the boiler. |

**Dark engines:** Old Samson (`train-crane-steam`). The front deck carries
packing timbers under a hook and a white-painted jib tip. There is no forward lamp.
Brindle (`train-loco-works-tank`) has no lamp on the door or footplate.
The placeholder tank engine (`train-placeholder`) has a blank smokebox face and no lantern.

## Engines to be found

A waiting engine starts completely dark. Copper Kestrel is a listed park train with
`waits`, while Brass Halcyon is made from `find` and also waits. The first movement or
manual regulator opening sets `hasDriven` for the run. Finding or following alone leaves
them dark. An engine on shed shows only windows and fire until followed or sent out.
The mission switch `train.lampsOut` darkens the entire consist (see `daylight.md`).

A layout's `find: [{ loco, name, at, alongM, facing }]` leaves an engine standing to be found
(the user, 2026-12-27: "hidden from the list of trains to operate until it has been discovered;
once found, it starts in the engine shed on future game starts"). `src/main.js` makes it a
waiting train with `hidden` set: it is in no train list, not on the map, and `nextTrain` passes
it by. When a train in the player's hand comes within `FIND_M` (40 m; `comesUpon` in `src/couple.js`),
from any of its vehicles to any of the engine's, it is found. The camera does not find it, nor a
train on Auto, nor another hidden engine; `game.run` looks as the frame loop does. Hidden wagons
are found by the same test (`src/wagons.js`), and `markSeen` is to be called by it (Plans 6 and
10). A note
says so, it joins the list, and its pack id goes into the setting `found` (`hasFound`,
`markFound` in `src/settings.js`), and its card joins the collection (`src/cards.js`), at once if that is
open; until then nothing in the collection tells of it. At later starts it is not made at its place; a roster
entry's `toFind: true` keeps it off every shed until found, and after that a shed with
`spares: 'all'` holds it. `?found=none` or `?found=<pack>,...` overrides what is kept for a
visit and keeps nothing (the tools' browser profiles remember, so a check that needs the engine
where it was left must say `found=none`). Thornfield hides Brass Halcyon on the foundry's
trailing siding (label `halcyon`).

Beside `found`, the settings keep `met` (every engine the player has had a card for since cards
began, found or only seen with `markSeen`, in the order got) and `improve` (`<pack>:can` or
`<pack>:done`, with `setImprovement` and `improvementOf`). `gotCards()` gives the order the cards
are numbered in: those found before `met` was kept, then `met`. `?seen=` and `?improve=` are the
address's words for them; any one of the three options speaks for all three for the visit.

## Cards

Every engine in `src/roster.js` has a collectable card. Its facts are the entry's `card` (the comment at the
top of the file says what each is), and rules read them through `engineFacts(id, state)`, never from
`card` or from the words printed: `gives`, `boiler` and `gauge` are the ones made to be asked.
`src/collection.js` says which cards the player has and what a front prints, `src/card.js` draws it,
`src/cards.js` is the panel. The bars are the figures as built, whatever the player has changed.

The cards are numbered from 1: first every engine that need not be found, in the roster's order, then those
marked `toFind` in the order the player got them (`gotCards`). So a new engine goes at the end of the roster,
or the numbers move; even there it moves those of the engines found. No page says how many there are.

An engine is given an improvement in the roster: `improvement: { until: { burns: '…' }, earned: 'Fuelled' }`
in its `card`, where `until` holds the facts that read otherwise before it is made. Nothing shows until
`setImprovement(id, 'can')`: then the card has the round seal, "Can be improved", and the facts in `until`; after
`setImprovement(id, 'done')` it has its own facts again and the `earned` line under them. The seal says no more
than that: how is for the player to find out. `markSeen(id)` gives the card of an engine that cannot be driven yet.

A mark made while a card is on screen is not redrawn by itself: the caller in `src/main.js` must also call
`cards.refresh()`, as finding an engine does, and, if the followed engine's card is up (`card.open`),
`card.show(train.engine)`.

## Amnesia

The panel's Amnesia button (`forgetAll` in `src/settings.js`, `forget` in `src/main.js`) asks
once, removes every `train-driver:` key from local storage (settings, each engine's changed
figures, what was found, seen and earned, the changes seen), stops the frame loop and the sound,
and shows "All forgotten" with one button that opens the game afresh at its bare address. Nothing is stored
again on that page.
