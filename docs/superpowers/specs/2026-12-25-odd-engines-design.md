# Odd engines: a propeller trolley, a steam turbine engine and an atomic engine

Status: approved by the user, 2026-12-25 ("proceed"). The user agreed the three sketches in
conversation the same day; everything marked **my call** below was filled in afterwards, shown
to them, and stands unless they overrule it. Read by a builder check (Astra); its four questions
were settled as my calls and are marked "(builder check)".

## Intent

Three more locomotives that are interesting to watch because they are odd, and fun to drive
because each behaves differently under the hand. The user asked for:

- a steam turbine locomotive, designed after the real ones in Douglas Self's museum of odd
  locomotives, "interesting (janky) to observe and fun to drive", and an answer to what a
  turbine engine sounds like;
- a "Jules Verne atomic steam loco": what it would look like and how it would run;
- the 1931 Prop-Draisine from the museum's propeller page: it hauls no carriages, and is
  "perhaps a sprinty little world explorer".

All three turn out to need the same three things the engine does not have, so those come first.

## What exists today, and what is missing

- A train pack can turn only wheelsets, by distance travelled, and move rods from them
  (`generators/INSTRUCTIONS.md`, "Wheels and rods": "There is no separate spinning-node type").
  The one exception is the crane, whose slew and jib nodes the engine works by itself
  (`src/train.js` about line 136, `src/main.js` about 529). A propeller, a fan, a condenser
  drum or a control rod moves with the machine, not the wheels, and there is nothing general
  for that. Scene props already have such parts (`moving`: spin, rock, slide, in `src/scene.js`).
- Every engine pulls by one law (`_pull` in `src/train.js`): tractive effort at low speed, then
  power over speed, fading at top speed, multiplied by the regulator at once.
- A steam engine's voice is exhaust beats in time with the wheels and a hiss (both only for a
  pack with steam outlets), with a rumble and rail joints for every train (`src/sound.js`,
  planned by `src/voices.js`). The only continuous pitched sound is the brake squeal, which
  already takes the Doppler shift; nothing pitched follows the machine.
- `Train` already has a `heat` (boiler pressure, about 45 s to answer, `src/train.js` about
  line 754), which decides when the safety valves lift. It stays as it is.
- A `steam` exhaust puffs with the wheels; it streams steadily only when a pack has no wheelsets.
- The engine card's ranges (`RANGE` in `src/roster.js`) start at 20 t and 100 kW.
- `generators/pack.mjs` checks that every wheelset stands on the rails.

## Goals

1. **Machine parts** in a train pack: nodes that spin, rock or slide with a state of the
   machine instead of with the wheels.
2. **A driving law per kind of drive**, named in the roster entry (`drive: 'turbine' | 'atomic'
   | 'prop'`; none means the piston law of today, unchanged).
3. **Continuous voices**: whine, drone, roar and hum whose pitch and loudness follow the
   machine, with the Doppler shift the beats already have, and a few variants of each for the
   user to choose by ear (see `memory/sound-by-ear.md`).
4. Three new packs with roster entries, generated the usual way (`generators/<id>.mjs`,
   briefed to Astra as AGENTS.md says), each recognisably its own thing in the side view.
5. Existing engines look, sound and drive exactly as before.

## Non-goals

- No recordings: all three voices are synthesised. Measuring real turbine or aero-engine
  recordings for the catalogue is separate work.
- No adhesion or wheel slip model, no fuel or water, no reactor gameplay (no meltdown, no
  radiation, nothing to manage).
- The auto-driver does not learn the new laws (see "Auto-driver").
- No new camera, no cab interiors, no crew figures.

## Anti-goals

- Anything copied from an existing train game, or from a film or television design. The atomic
  engine must not look like the 1954 film Nautilus; the propeller trolley must not look like
  the television rail-zeppelin character. Real historical machines are the sources.
- A driving law so awkward that the engine is a chore. Each should take a minute to learn.

## Approaches

**A. Looks only.** Three packs on the present law and voice, with the propeller and fans left
still. Cheapest, but a propeller trolley that chuffs and a turbine with exhaust beats are
wrong in the one way the user asked about (sound), and nothing new happens under the hand.

**B. Shared engine work first, then one pack at a time (chosen).** Machine parts, drive laws
and continuous voices are built once, with the propeller trolley as the first user because it
is the smallest test of all three. The turbine engine and the atomic engine follow, each adding
its own law and voice. Three separately landable plans.

**C. Each engine as a special case in `src/train.js` and `src/sound.js`.** Quicker for the
first, but three sets of `if (pack === ...)` and nothing for a fourth odd engine or for
generated packs to use.

B was chosen: the user approved building the shared work with the trolley first.

## The shared work

### Machine state

Each train carries a few numbers from 0 to 1 that the laws, the moving parts, the smoke and the
voice all read. They are worked out every frame from the regulator, whoever is driving:

| State | Meaning | Follows |
|---|---|---|
| `revs` | how fast the prime mover turns | prop: the regulator, about 1 s behind, never below an idle of 0.25 while the engine is in use. Turbine: road speed over top speed (it is geared to the wheels). |
| `draught` | fans and blowers | the regulator, about 2 s behind; 0.15 at a stand |
| `steam` | turbine only: steam at the blades | the regulator, about 3 s behind |
| `pile` | atomic only: steam being raised | the regulator, about 12 s behind rising and 20 s falling |

The time constants are starting values to be tuned by driving; they live in one place. (`pile`
is not the existing `heat`, which every steam engine keeps.)

Stored pull is never a surprise (builder check):

- When the reverser is moved, or a train passes between the player and the auto-driver, `steam`
  and `pile` drop at once to what the regulator asks. On the atomic engine what was stored goes
  out through the safety valves, so the driver sees and hears it go.
- At a stand with the brake full on, an engine with a `drive` does not move, whatever its
  states. The old engines are left as they were — they still roll down a bank with the brake
  full on — so that nothing old changes (a decision made while building, 2026-12-25: only
  `brakeHolds` in `src/drive.js` holds one, and it asks for a drive).

### Machine parts (pack contract)

A train pack may list `moving` parts in its `train` block, in the vocabulary scene props
already use, with a state instead of a fixed rate:

```json
"moving": [
  { "node": "propeller", "kind": "spin", "axis": "z", "by": "revs", "perMin": 900 },
  { "node": "control_rods", "kind": "slide", "axis": "y", "by": "throttle", "travelM": 0.6 }
]
```

`perMin` is the rate at state 1. `by` may be `revs`, `draught`, `steam`, `pile`, or `throttle` (the
regulator itself, no lag). Nodes follow the rules of wheelsets and rods (direct child of the
scene root, no rotation, unit scale) and may be listed in a truck. A fast propeller or fan is
drawn as its blades; whether to add a blur disc at speed is left to the builder.

A pack may also name parts that glow: `"glows": [{ "node": "fins", "by": "pile", "colour": "#ff5a1e" }]`
raises the emissive colour of the node's materials with the state.

`generators/INSTRUCTIONS.md` changes in the same commit as the engine, and its sentence "There
is no separate spinning-node type" goes.

### Driving laws

The laws live in a new pure module (no three.js, no DOM; **my call**: `src/drive.js`) so they
can be tested in Node like `src/voices.js`. `_pull` in `src/train.js` asks it. Each law gives
the acceleration available at a speed, given the roster figures and the machine state.
Overdrive (O) multiplies the figures as it does today.

- **piston** (no `drive`): today's law, to the last digit.
- **prop**: thrust, not adhesion. Poor at a stand (a fixed-pitch propeller is stalled), best
  at about 40% of top speed, then power over speed down to nothing at top speed. Thrust
  follows `revs` above idle, so it answers the regulator about a second late; at idle the
  propeller turns and gives no thrust at all, so with the regulator shut the trolley only
  coasts (builder check). No reverse thrust: with the
  reverser back it creeps at no more than 8 km/h (**my call**; the page says nothing).
- **turbine**: weak from rest, strongest from about half speed up, and no fade until the top
  speed itself. Pull follows `steam`, about 3 s behind the regulator (it has to reach the blades).
  Reverse is a separate small turbine: 30% of the power and no more than 30 km/h. (The museum
  gives Reid-MacLeod's reverse turbines 70%; ours is meaner on purpose, **my call**.)
- **atomic**: the piston law exactly, fading at top speed as it does today, with `pile` in
  place of the regulator (builder check: no curve of its own). Power builds over 10 to
  20 seconds and dies as slowly, so the driver shuts off early for a stop and brakes against
  what is left.

### Smoke and steam

- A new exhaust type, `plume`: a steady stream whose strength follows `draught`, never puffs.
- A new exhaust type, `gush`: a low cloud of steam from that point for the first 30 m after a
  long stand (what drain cocks do today, but placed by the pack, since the turbine has no
  cylinders).
- `safety` also lifts whenever `pile` is more than 0.3 above the regulator (atomic: shutting
  off with the pile hot), for as long as that lasts.

### Continuous voices

`src/voices.js` plans them (pure, tested); `src/sound.js` holds the oscillators and noise
streams per train and retunes them each frame. A roster entry with a `drive` gets no exhaust
beats unless its plan asks for them. Loudness is set against the plain exhaust the same way a
measured exhaust is.

Each new voice ships with two or three named variants, switchable while the game runs
(**my call**: in the settings panel under Sound, and by `?try=`, as the listening spikes were),
with the chosen one kept as the default once the user has picked. No agent can hear them: each
is rendered with `tools/voice-render.sh` and its spectrogram checked for the planned tones at
the planned frequencies, and reported as measured, not heard. The renderer normalises each
file by itself (`tools/voice-test.html` about line 50), so loudness is compared from the peak
it records before normalising.

### Small things

- `RANGE` reaches down to 1 t, 20 kW and 1 kN, and the card shows the kind of drive.
- A pack may say `"couples": false`: the train is that vehicle alone whatever `?consist=`
  says, the yard does not couple wagons to it (it still buffers up, and still crashes above
  4 m/s), and it is never booked for a yard trip. The places: `makeTrain` in `src/main.js`
  (about line 166, which loads the rake and overwrites the pack's service, so both must be
  settled before the train is assembled) and yard contact, coupling and booking in
  `src/shunt.js` (about lines 211-243 and 273). The engine shed may still turn it.
- A pack may say `"tyres": true`: no rail-joint knocks, and a soft hum in place of the rumble.
- A roster entry may set `tipsAt` (a fraction of the standard 58.5 m/s² sideways limit).
- A jackshaft is a wheelset that carries no rail wheels: the contract and the check in
  `generators/pack.mjs` allow a wheelset marked `"jackshaft": true` to stand off the rails.

### Auto-driver

Trains running by themselves are driven as now: the auto-driver sets speed within what the
piston law would allow and is not held back by lag, weak starts or the feeble reverse. The
machine states still follow its regulator, so parts, smoke and sound are right. The laws
apply in full only under the player's hand. (Simplest thing that cannot break block working;
**my call**.)

## The three engines

Names are this project's own and can be changed on the engine card. Each roster entry says
which figures are published and which are estimates, as the others do.

### 1. The propeller trolley (`train-loco-prop`, "Gadfly")

Source: Douglas Self, "Propellor-Driven Locomotives"
(`http://www.douglas-self.com/MUSEUM/LOCOLOCO/proprail/proprail.htm`, read 2026-12-25): the
Prop-Draisine of 1931, "Propeller trolley for a mining company in Congo", known from one
picture in "The New Universe". Stated there: four pneumatic tyres, eight little rail wheels
running in grooves, a big pulley or chain wheel behind the propeller, a headlight concentric
with the propeller, a poor propeller guard. Nothing else is known, so every figure is an
estimate and the roster entry says so.

- **Look:** an open steel frame about 4.5 m long on our gauge. The four tyres run on the rail
  heads; four pairs of small flanged guide wheels keep it there. A petrol engine amidships
  with an exposed radiator and an exhaust stub; a belt up to a big pulley; a two-blade wooden
  propeller about 1.8 m across at the front, the headlight in its hub, a token hoop of a
  guard; a bench seat, a fuel can, a canvas awning on four poles.
- **Moves:** propeller and pulley with `revs` (always turning at idle), the two tyred axles
  and the four guide-wheel axles as wheelsets.
- **Drives:** `prop`. About 10 s to reach 20 km/h, about 35 s to 100 km/h, top speed
  140 km/h (the speed the page gives the 1917 Aerowagon; the user asked for sprinty).
  `tipsAt: 0.6`, so it comes off an R144 corner at about 137 km/h and an R160 corner at about
  145 km/h (**my call**; see `memory/accidents-wanted.md`). On the default line that means
  (builder check): flat out it takes the fast line, whose corners are R160, and stays on;
  held on the main line by hand, or in overdrive anywhere, it comes off. A grown world has
  R144 corners on either line, so there flat out is a risk everywhere.
- **Runs as:** `couples: false`, `tyres: true`, service `light` (calls nowhere). It suits the
  grown world: `/?world=<seed>&loco=train-loco-prop`.
- **Sounds:** an unsilenced engine (a harsh tone at the firing rate with strong harmonics),
  a propeller drone at the blade rate, and wash (broadband noise), all following `revs`, not
  road speed; tyre hum. The page says of the Dringos machine's bare exhaust stub: "this was
  not a quiet machine".

### 2. The turbine engine (`train-loco-turbine`, "Spindle")

Sources: the museum's turbine pages, read 2026-12-25 (kept as text under
`scratch/research/douglas-self-text/`). It is a composite, no one real engine:

| Feature | Taken from |
|---|---|
| Turbine in a gear case ahead of the coupled wheels, driving a jackshaft and coupling rods | Zoelly (Swiss, 1919); Italian State 685.410 (1933) |
| Condenser tender with four fans blowing downwards | the Swedish-built Argentine engine (1923–25) |
| A rotating condenser drum at the tender's rear | Armstrong-Whitworth (1922) |
| A fan in the smokebox instead of a blast pipe; a small second chimney | Krupp-Zoelly T18 1001 (1928) |
| Clouds of steam at starting | Reid-MacLeod (1924): "enormous amounts of steam" |
| A separate small reverse turbine | most of them |

- **Look:** about 24 m with its tender. Leading bogie, a blind jackshaft, three coupled axles,
  a trailing axle; no cylinders, no pistons, no valve gear. A bulging gear case low at the
  front with lagged steam pipes into it; a fat exhaust trunk running back along the boiler to
  the tender. The tender is a louvred box with four fans in its roof and a drum at its rear.
- **Moves:** wheels, jackshaft and coupling rods with the wheels; the four fans and the drum
  with `draught` (the drum slowly); the smokebox fan seen through a grille, with `draught`.
- **Smokes:** `plume` at the chimney, `gush` at the gear case, `safety` on the boiler.
- **Drives:** `turbine`. Figures: **my call**, those of the LMS Turbomotive if its article
  gives power, effort, top speed and weight, otherwise those of the Krupp-Zoelly engine (the
  museum gives 2,000 hp at 6,800 rpm); the builder looks them up and marks the rest estimates.
- **Sounds:** no exhaust beat at all.
  - a gear whine whose pitch rises with road speed (the turbine is geared to the wheels), with
    a second, higher tone from the turbine blades;
  - a fan roar that follows the regulator, not the speed;
  - a steady low hum from the condenser fans, there even at a stand;
  - a soft continuous rush at the chimney;
  - rod clank at low speed, twice a turn.
  The museum's pages say nothing about sound (the nearest is Reid-MacLeod's "almost entire
  absence of vibration, oscillation and rail pounding"); this is reasoned from how the
  machine works.

### 3. The atomic engine (`train-loco-atomic`, "Radium Queen")

The museum has no atomic page; this one is invented, in the manner of a Victorian scientific
romance. A pile is a boiler that never goes out and cannot be turned down quickly, and
everything about it follows from that.

- **Look:** about 23 m, no tender, no coal, no chimney. A riveted iron hull with brass bands
  and a ram prow; amidships a domed pile with thick round portholes that glow; on top of the
  dome a ring of brass control rods; along both flanks banks of radiator fins; the cab at the
  very back behind a lead wall, with slit windows. Two big outside cylinders driving four
  coupled axles, with a six-wheel truck under the prow and another under the cab to carry the
  weight.
- **Moves:** wheels and rods as on any engine; the control rods slide up with the regulator
  (at once); a brass governor on the dome spins with `pile`.
- **Glows:** portholes with `pile`; the fins dull red when `pile` is high.
- **Smokes:** nothing at the chimney (it has none). `safety` on the dome, roaring whenever the
  driver shuts off with the pile hot. A `wisp` over the fins.
- **Drives:** `atomic`. Very heavy, with great effort and power. Figures:
  those of the 1954 University of Utah "X-12" study if the builder can find them published
  (remembered, not verified: about 7,000 hp and 360 t); otherwise estimates, marked so.
- **Sounds:** exhaust beats, muffled and at less than half the usual loudness (it exhausts
  into a condenser, not up a chimney); a deep hum that swells with the pile, two tones slightly
  apart so that it throbs (`pile`); the blow-off roar. It has `facts` (two outside cylinders, its
  driver diameter), so the beats come from the catalogue like any engine's.

## Checking

- Node tests for `src/drive.js` (each law: the acceleration figures above, reverse limits, the
  piston law equal to today's `_pull` over a table of speeds) and for the voice plans.
- `generators/pack.mjs` checks for `moving`, `glows`, `jackshaft`, `couples`, `tyres`.
- Each pack: stills from the side at two moments showing the machine parts in different
  positions, in both track looks; the state line of `tools/shot.sh` reporting the machine
  state. Stills are stills: say that motion was not watched.
- Each voice: rendered and measured as above.
- A headless run of each engine driven flat out round the default line with accidents on
  (the trolley stays on by the fast line), one of the trolley held to the main line (it comes
  off at the first R144 corner it meets above 137 km/h), and one of the trolley round a grown
  world with `?accidents=off`; nothing overlapping and no errors.
- Stopping: each engine brought to a stand from speed and left with the brake on does not
  move; the reverser moved at a stand with the atomic engine hot does not send it backwards.
- AGENTS.md (layout table, useful URLs, Engines, Known gaps) updated in the change that makes
  each thing true.

## Order

Three plans, each landable by itself:

1. Shared work and the propeller trolley.
2. The turbine engine.
3. The atomic engine.

## Left to the builder

Field names and where code lives beyond what is said above; exact curves and time constants
(to the acceptance figures); the pack geometry within the descriptions; how a fast propeller
is drawn; the voices' exact frequencies and the variants offered; which published figures the
roster entries use, each marked published or estimated.
