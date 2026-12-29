# Driving lamps: light from the lamps an engine carries (design, 2026-12-29)

## Why

The user, driving at night: "light coming from a ball in front of the engine - it looks odd." The
ball is the head-lamp glow of `Sky.trainLamps` (`src/sky.js`): a soft disc 1.5 m across, hung
0.12 m ahead of every leading vehicle at 1.45 m up, whatever the model. The beam starts from the
same place unless the pack gives a `headlamp`, which only `train-loco-gyro` does. The user wants
"the light emit from the engines driving lamps: there may be none, 1, 2, 3 or maybe more", with "a
light source appropriate to that model of train, its vintage and theme".

## Goals

- Each engine's light comes from the lamps modelled on it: a small glow on each lamp's glass, and
  real light thrown down the line from each lamp.
- The light is of a kind that suits the engine (oil, acetylene, carbon arc, electric and so on).
- An engine with no driving lamp is dark: no glow, no beam. The user: "ok if some more models are
  dark - let me know which engines". The report to the user lists them.
- Any train's lamps can be put out by the program, for missions (the user: "having dark engine is
  also desirable for some missions; we are adding one in radium queen WIP").

Not goals: adding lamps to a model that has none; rear lamps for running backwards; real light
from trains the player is not with; shadows from the beams; lamps on wagons and coaches; making an
engine wholly dark (its lit windows and lamp-glass faces are turned up by `Sky.collect` by
material: putting those out is the Radium Queen mission's own work, on `radium-mission-2`).

Would make it a failure: any glow that floats clear of the model; a lamp that glows through the
boiler when seen from behind; a night frame rate the user feels, with no way back.

## Approaches

1. One beam a train, from the middle of its lamps. Cheapest; two lamps read as one pool at 50 m.
   Kept as the fallback the player can choose.
2. **A real beam from each lamp, up to three (chosen by the user:** "2, this is preferred, with 1
   as a settable fallback if it is too much for the UX").
3. The program finds lamps itself from `Lamp glass` meshes. Dropped as a program feature (imported
   models carry no such name and the kind cannot be guessed); taken up by the user as the *method
   of survey*: "astra agent can find it with front end model viewings". The lamps found are written
   into each pack.

## The design

**The pack says where its lamps are** (`generators/INSTRUCTIONS.md`, checked in
`generators/pack.mjs` and tolerantly by the loader). Schema 1.6.0 (my call): this lands on master
first, so the narrow-only contract that the roadmap on `radium-mission-2` also calls 1.6.0 becomes
1.7.0 when that branch merges; a manifest with both fields takes the higher number. (Not 1.5.9, which the user asked about: the
third figure is for a change that adds no field, and `pack.mjs` picks the number from the fields a
manifest has, so a new field is a new middle figure.)

```json
"lamps": [ { "at": [0, 3.05, 11.2], "kind": "oil", "sizeM": 0.28 },
           { "at": [-0.85, 1.4, 11.6], "kind": "oil", "sizeM": 0.2 } ]
```

`at` is the middle of the glass in the pack's axes; `sizeM` the glass's width; `kind` one of a
short table. Optional `colour` and `reachM` override the kind's, for a themed engine. `headlamp`
goes: the gyro's becomes a one-lamp list, and a manifest that still has `headlamp` is read as one
lamp (`arc: true` → `arc`, else `oil`) so nothing outside this repo's packs breaks.

**The kinds** live in a new pure module, `src/lamps.js` (no three.js, no DOM), with the plan of
what to draw. Starting figures, the builder's to tune by eye, keeping their order of strength:

| kind | colour | reach | strength | manner |
|---|---|---|---|---|
| `oil` | warm yellow | 60 m | the present `BEAM_OIL` shared out | steady, slight waver |
| `acetylene` | white, a little green | 110 m | about twice oil | steady |
| `electric` | warm white bulb | 150 m | about three times oil | steady |
| `arc` | hard blue-white | 180 m | the present `BEAM_ARC` | the present flicker |
| `sealed` | clean white, tight beam | 220 m | as arc | steady (diesels, modern units) |

**Whose lamps.** A train's lamps are those of the first vehicle in it that has any. When that
vehicle leads, they burn at full power. When it does not (an engine propelling wagons or coaches),
the user's rule (2026-12-29): its lamps stay lit at half power, and the leading vehicle carries one
lamp more on the middle of its front end, of the engine's first lamp's kind at half that lamp's
power. That lamp is a glow of a lamp's size on the end of the vehicle, 1.3 m up (my call), and a
beam like any other; the three-beam limit counts it. A train with no vehicle that has lamps is
dark, in a mine too.

**Glows.** Each of those lamps gets a soft sprite on its glass, about three
times `sizeM` across, coloured by kind. It fades out as the camera comes round behind the lamp
(by the angle between the vehicle's forward and the line to the camera), so nothing glows through
the engine from the cab. The old head ball goes. The red tail lamp stays but shrinks to a lamp's
size and sits on the end of the last vehicle (my call; the user spoke of the front only).

**Beams.** The scene keeps three spot lights in place of today's one. With the setting at *each
lamp* (the default) the train the player is with throws one from each of its lamps, aimed down
the line from the lamp's own place; with more than three lamps, the nearest are thrown as one from
their middle until three remain. With the setting at *one beam*, one light from the middle of all
the lamps carries their strength together (capped at the arc's) and the other two are taken out of
the scene, so they cost nothing. The setting is `beams: 'each' | 'one'` in `src/settings.js`, on
the settings panel beside the time of day. Strength follows `dark` and stops at a derailment, as
now.

**Lamps out.** `train.lampsOut = true` puts out that train's glows and beams (head and tail). No
play sets it in this change; `?lampsout=1` sets it on the player's train so it can be checked.

**The survey (Astra, one engine at a time).** For each of the 14 engine packs (`train-loco-*`,
`train-br01`, `train-cc0-transit-01`, `train-crane-steam`, `train-placeholder`): look at the model
from the front and front three-quarters by day (`tools/shot.sh`), find every forward driving lamp,
take each one's place from the generator's own numbers or, for an imported model, from the GLB's
meshes, and write `lamps` (in the generator and re-run it for a generated pack; by hand, with a
line in `provenance.changes`, for an imported one). No model geometry changes, so no portrait is
remade. The kind is chosen from the engine's roster facts (`src/roster.js`), its look and its
period, and the reason given in one line. An engine with no lamp gets no `lamps` and goes on the
dark list. The three built-in box vehicles of `src/train.js` have no lamps and are dark.

**Who does what.** Astra (Paseo, `codex/gpt-6.3-astra`) builds, in a worktree on branch
`driving-lamps`: first the program (format, `src/lamps.js`, `src/sky.js`, the setting, tests,
docs), then the survey pack by pack. Claude plans, briefs, reviews each piece and looks at every
still. `radium-mission-2` does not touch `src/sky.js` or the atomic pack today, so the two do not
collide. Radium Queen is an ordinary engine here; the dark one is another engine that the mission
adds, which gives no `lamps` or sets `lampsOut` when that branch merges.

## Checks

- Node tests of `src/lamps.js`: the kinds table, a pack's `lamps` checked, the plan for 0, 1, 2, 3
  and 5 lamps under each setting, an engine behind wagons (half power and the one lamp ahead), the old `headlamp` read, `lampsOut`.
- The existing `trainLamps` tests in `tests/train-parts.test.mjs` kept passing or rewritten to the
  new behaviour, not deleted.
- For every engine, stills at `time=22`, looked at by Claude: front three-quarters (glows on the
  glass, none floating), from the driver's desk (no glow in the face, pools on the line), one
  of a dark engine, and one of an engine propelling wagons. One still with `beams` at *one beam*, one with `lampsout=1`.
- The cost: median frame time at night in Thornfield with three beams, one beam and none, by
  script on this machine. The figures are reported as they are (a shared GPU in headless Chrome is
  not the user's laptop); the default stays *each lamp* whatever they say, and the user changes it
  by feel (my call).
- `npm run test:all`, `node tools/check-layout.mjs`, `PORT=8124 tools/baseline.sh check` (night
  items will change: remade and looked at), a changelog entry, `docs/agents/daylight.md`,
  `known-gaps.md`, `engines.md` and the `AGENTS.md` table brought up to the code.

## Left to the builder

The figures in the kinds table; the fade angle of a glow; how lamps are grouped when there are
more than three; the exact wording on the panel; whether the far stand-in (beyond 300 m) shows one
glow or each.

## Amended 2026-12-29

> looking good. a) lets fix that issue with the garret
> b) it seems only the active train now throws a light, trains passing appear to run dark

A lamp can name its carrying truck in schema 1.6.0. Its glass coordinates are still
measured straight. The glow, beam and aim follow that truck on curves, including all
three lamps on Millbrook Mammoth's front engine.

A passing train is seen coming. A glow seen from more than 40 m is drawn larger (a floor of 0.45
degrees of view, a cap of 6 m), brighter for a stronger kind of lamp; from behind only the red tail
shows. The spots the followed train does not use go to the nearest other lit trains within 400 m,
one beam each, held until a nearer train has been nearer for a second. In *one beam* there is no
spare. (Astra wrote this and its tests; Claude finished the checks when Astra's allowance ran out.)

> it seems the other running trains lamps dont light up yet

With three lamps Ashby Belle used every spot. Now the scene keeps five, with up to three
for the followed train and all remaining spots for other trains, including the shunting pilot.
In *one beam* one spot serves the followed train and a second serves the nearest other train.
The 400 m and one-second rules still apply. The glare floor is now 0.9 degrees, capped at 14 m.

> certain trains, like the kestral in the park and the gyro explorer, should really be totally dark until its starting to drive. unselected shed engines that are just moving between bays or resting should have cabin lights on (if applicable) but dont need their head lamps unless selected by the player.

Copper Kestrel is a listed park train and Brass Halcyon starts hidden. Both have
`waits`. Neither discovery nor selection lights them. First movement or opening the
regulator by hand lights them for the rest of the run. A mission's `lampsOut` darkens
the whole consist until cleared. Engines on shed keep cab lights and fire, gaining
running lights on selection or departure. All other trains run lit unless derailed.
