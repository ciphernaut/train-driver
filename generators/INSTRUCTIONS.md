# Generator instructions

You are given a crude input (a short description, optionally a photo or sketch) and
must return one **asset pack** the game can load without any engine change.

## What to deliver

```
generators/<id>.mjs        the script that builds the pack (deterministic, no network)
packs/<id>/manifest.json
packs/<id>/model.glb       self-contained glTF 2.0 binary, textures embedded
packs/<id>/portrait.png    (an engine only) the picture on its card, made afterwards by tools/portrait.sh
```

`node generators/<id>.mjs` must recreate the script's two files exactly. Build geometry in code
(three.js is installed; write the GLB with whatever works under Node 22 and say what you used).
Do not download models, textures or anything else. Original work only: no names, liveries,
logos or look taken from any existing game.

The generator does not make the portrait, because it runs no browser. Whoever checks the pack by
eye runs `tools/portrait.sh <id>` (it needs the dev server) after every change to the model, and
looks at the picture. The manifest does not name it and `schemaVersion` does not change for it. The
engine's entry in `src/roster.js` needs `card`: the facts its card prints.

## Conventions (all packs)

- Metres. Right-handed. +Y up. **+Z is forward along the track.** X is across the track.
- Scale is baked in; the root transform is identity.
- Standard gauge: rails are 1.435 m apart, centred on X = 0. Rail-top is Y = 0. (A vehicle that
  also runs on narrow gauge is still built at standard: see "Wheels that change gauge".)
- The engine draws the rails, sleepers and ballast. Never model track.
- PBR materials (`MeshStandardMaterial`-compatible). No external files, no scripts.
- Budgets: train vehicle 15k-80k triangles, a whole stop (station or depot) up to 60k, at most 8 materials,
  model.glb under 10 MB. Must stay usable on an Android tablet.
- Finishes: generators that use `generators/pack.mjs` pick a finish by index: 0 Paint and masonry,
  1 Iron, 2 Glass, 3 Bright metal, 4 Lamp glass (faint glow), 5 Molten (strong orange glow, for
  molten slag or fire). Colour comes from vertex colours.
  The engine goes by these names as it gets dark (`src/sky.js`): Lamp glass and Molten are turned
  up, plain Glass is lit from inside (so use Glass for windows, not for things that should stay
  dark), and every mesh of Molten gets a glow round it and may get a lamp that lights what
  stands near: keep Molten for fire, hot metal and slag.

## kind: "train" (one vehicle per pack)

- Origin at the vehicle's mid-length, on the track centreline, at rail-top.
- Nothing below Y = 0 except wheel flanges, and those reach exactly 0.025 m below it: `pack.mjs`
  holds the lowest point of the model to Y = -0.025 (every bound is compared to five decimal places).
- Loading gauge: at most 3.1 m wide, 4.6 m high.
- Model at least one driving lamp on every new engine and list each in `train.lamps`
  (schema 1.6.0). See "Driving lamps and seats".
- Wheels must sit on the rails (tread centres at X = +-0.7175 +- 0.05).
- Something that should turn with the wheels but is not a rail wheel (a flywheel, a gear) is
  built into the mesh of a wheelset node, on that axle (on a vehicle that changes gauge, with
  limits: see "Wheels that change gauge"). A node that moves with the engine's
  machine state instead of with the wheels — a propeller, a fan, a lever — is a machine part:
  see "Machine parts" below.
- If you can, make each wheelset a separate named node `wheelset_<n>` whose local origin is on
  its axle centre, so the engine can spin it; list them in the manifest. Otherwise use "rigid".

```json
{
  "schemaVersion": "1.1.0", "id": "<id>", "kind": "train",
  "displayName": "...", "style": "authored", "units": "m",
  "coordinates": { "up": "+Y", "forward": "+Z", "handedness": "right" },
  "files": { "model": "model.glb" },
  "train": {
    "role": "locomotive | coach | wagon",
    "service": "passenger | freight | breakdown | light",
    "gaugeM": 1.435, "lengthM": 0, "widthM": 0, "heightM": 0, "railheadYM": 0,
    "bogieCentresZM": [-0.0, 0.0],
    "restsOnZM": [0.0, -0.0],
    "wheelsets": [ { "node": "wheelset_1", "zM": 0, "radiusM": 0 },
                   { "node": "wheelset_2", "zM": 5.9, "radiusM": 0.99 } ],
    "animation": "rigid | wheels | rods",
    "scaleSource": "authored"
  },
  "provenance": { "sourceType": "generated", "generator": "generators/<id>.mjs", "input": "<the crude input>" }
}
```

`lengthM` is over buffers/couplers. `lengthM`, `widthM` and `heightM` must be those of
the geometry exactly, and the model must reach equally far each way from its origin: its bounding box,
to five decimal places, runs from `-widthM / 2` to `widthM / 2` in X, from -0.025 to `heightM` in Y and from
`-lengthM / 2` to `lengthM / 2` in Z. A vehicle that does not
couple (`"couples": false`) has neither: its `lengthM` is the whole model, end to end. A length in a
brief ("a frame about 4.5 m long") is the part it names, not necessarily `lengthM`.

`"couples": false` (the vehicle always runs alone: nothing is put behind it and a yard will not
couple wagons to it; give it `"service": "light"`, which calls nowhere).

`"tyres": true` (in `train`): the vehicle runs on tyres rather than on rails: it is given a soft
hum in place of the rumble, and there is no knock at the rail joints. Its wheelsets are still
listed and still checked against the rails.

`"couples"`, `"tyres"` and a `moving` list (present even when empty) need `schemaVersion`
`"1.2.0"`, unless a newer rule below applies (a jackshaft or `steam` part needs 1.3.0; a
`pile`/`rods`/`spin` part or a `glows` list needs 1.4.0; `gaugesM` needs 1.5.0 and
`lamps` needs 1.6.0). The schema rules below give the full
precedence, newest first.

### Wheels and rods (how the engine animates them)

- Every `wheelset_<n>` node, and every rod or crosshead node, must be a **direct child of the
  scene root with no rotation and unit scale**, so its local axes are the pack axes. The one
  exception is a connecting or rocking rod, which carries its built angle in `rotation.x`
  (nothing else).
- The engine sets `wheelset.rotation.x = a`, with `a = distance travelled / radiusM` (0 as built).
  A point on the wheel at (y, z) = (0, r) from the axle moves to (-r sin a, r cos a).
- Steam locomotives: add `"rods"` to the `train` block and set `"animation": "rods"`.
  Crank pins are part of the wheel mesh. Build every rod in the position it has at `a = 0`.

```json
"rods": [
  { "type": "coupling", "node": "rod_coupling_L", "wheelset": "wheelset_2",
    "crankRadiusM": 0.33, "phaseRad": 0 },
  { "type": "connecting", "node": "rod_main_L", "wheelset": "wheelset_2",
    "crankRadiusM": 0.33, "phaseRad": 0, "lengthM": 3.1,
    "axleYM": 1.0, "axleZM": 1.5, "crosshead": "crosshead_L" }
]
```

- `phaseRad` is the pin's angle as built: the pin sits at (y, z) = axle + (-R sin phase, R cos phase).
  The two sides are quartered: their phases differ by pi/2.
- `coupling`: the node is translated only, by the pin's displacement. It stays level.
- `connecting`: the node's origin is the small-end pin (at the crosshead); the rod's geometry runs
  from the origin along local **-Z** for `lengthM` to the big-end pin, and the node's own
  `rotation.x` as built must already point it at the pin. `axleYM`/`axleZM` locate the driven axle
  in pack space. The cylinders are ahead (+Z) of that axle. The engine slides the node along Z at
  its built height, and sets `rotation.x = atan2(pinY - nodeY, nodeZ - pinZ)`.
- Cylinders behind the driven axle (the rear unit of an articulated engine): add
  `"cylinders": "behind"` to the connecting rod. Then the crosshead is behind (-Z of) the pin, the
  rod's geometry runs from the origin along local **+Z** to the big-end pin, and the engine sets
  `rotation.x = atan2(nodeY - pinY, pinZ - nodeZ)`. Everything else is the same.
- When a rod belongs to a truck (see below), `axleYM`/`axleZM` and the node positions are still
  given in pack space as built, on straight track.
- `crosshead` (optional): a node (crosshead plus piston rod) translated along Z with the small end.
- Valve gear: **nothing may hang still in front of a turning wheel.** A return crank is part of
  the wheel mesh, like a crank pin. The rod it drives (the eccentric rod) is a `rocking` rod, and
  the link it swings (the expansion link) is its `link`:

```json
{ "type": "rocking", "node": "rod_eccentric_L", "wheelset": "wheelset_2", "link": "link_L",
  "crankRadiusM": 0.26, "phaseRad": 0.4, "lengthM": 2.75, "axleYM": 1.0, "axleZM": 1.5 }
```

  - `crankRadiusM`/`phaseRad` describe the return-crank pin the same way as a crank pin. Its phase
    is about a quarter turn from the main crank pin on the same side.
  - The rod node's origin is the pin at the **link's foot**; its geometry runs from the origin
    along local **-Z** for `lengthM` to the return-crank pin, with the built angle in `rotation.x`.
  - The `link` node's origin is the link's fixed pivot; no rotation as built. The foot pin is
    part of the link, at the rod node's origin.
  - The engine keeps the rod on the return-crank pin and on the foot, swinging the link about its
    pivot: it sets the rod node's Y, Z and `rotation.x = atan2(pinY - footY, footZ - pinZ)`, and
    the link's `rotation.x` to the angle the foot has swung through. Choose lengths so the two
    circles always meet (pin-to-pivot distance stays between `|lengthM - reach|` and
    `lengthM + reach`, where reach is pivot to foot).
  - The link may be ahead of or behind the return crank; the rod always runs from the foot
    along local -Z to the pin as built, so build it pointing the right way.
  - Gear beyond the link (radius rod, combination lever, valve spindle, reach rod) may be static,
    but must not be drawn attached to the crosshead or to anything else that moves.

> **A jackshaft** is a shaft with cranks and no rail wheels, driven by gears and coupled to the
> driving wheels by rods. List it among the wheelsets with `"jackshaft": true` and `"axleYM"`,
> the height of its shaft: `{ "node": "wheelset_3", "zM": 5.9, "radiusM": 0.99,
> "jackshaft": true, "axleYM": 0.99 }`. `jackshaft`, if given, must be the boolean `true` or
> `false`; only literal `true` makes a jackshaft. `radiusM` and `axleYM` must be finite and
> positive, `radiusM` must match that of a rail wheelset on another node (no two wheelset entries
> may name the same node), and the node must carry at least one mesh. Its `radiusM` is the radius
> of the rail wheels it is coupled to, so that the engine turns it exactly as it turns them (the
> engine sets `rotation.x = distance / radiusM` for it too). It needs schema 1.3.0, as does a
> part moved by `steam`. Its node stands at `[0, axleYM, zM]`; nothing of it comes below Y = 0.1
> at any angle and it touches no rail. It is in no truck and is not what the vehicle rests on.
> Its crank pins are part of its mesh, at the same `crankRadiusM` and `phaseRad` as the pins of
> the wheels it is coupled to; a coupling rod that reaches from it to the wheels is one node,
> names any one of those wheelsets, and is carried round level by all the pins at once.

### Wheels that change gauge

A few vehicles run on two gauges: standard, rails 1.435 m apart, and narrow, 0.861 m, on the same
centre line. At a gauge changer (4.6 m of special track, which the engine draws) each wheel slides
0.287 m along its axle towards the middle, or back out. A pack for such a vehicle says so and is
built so that the engine can move the wheels. This is the shape of it for a four-wheeler with
sprung guide wheels at one end:

```json
"gaugeM": 1.435,
"gaugesM": [1.435, 0.861],
"wheelsets": [ { "node": "wheelset_1", "zM": 1.7, "radiusM": 0.35 },
               { "node": "wheelset_2", "zM": -1.7, "radiusM": 0.35 } ],
"gaugeParts": [ { "node": "guide_front_l", "side": "l", "zM": 2.6 },
                { "node": "guide_front_r", "side": "r", "zM": 2.6 } ]
```

```
root
  wheelset_1            the axle shaft alone, at [0, 0.35, 1.7]
    wheelset_1_l        the whole wheel at +X
    wheelset_1_r        the whole wheel at -X
  wheelset_2            the same, at [0, 0.35, -1.7]
    wheelset_2_l
    wheelset_2_r
  guide_front_l         a guide wheel and its arm, at +X
  guide_front_r         the same at -X
```

- `gaugesM` is exactly `[1.435, 0.861]`. `gaugeM` stays `1.435`: **build the whole model at
  standard gauge**, as any other. Everything else in these instructions holds for it as built.
- **Sides:** `l` is the +X side and `r` the -X side, everywhere (left and right facing +Z).
- **Wheels:** every node in `wheelsets` stands at `[0, radiusM, zM]`, a direct child of the root,
  and has exactly two child nodes, `<node>_l` and `<node>_r` (`wheelset_1_l`, `wheelset_1_r`),
  with no rotation and unit scale. Each holds one wheel's whole mesh: tyre, flange, spokes, hub,
  hub cap and nuts. The simplest translation for them is `[0, 0, 0]`, with the wheel's geometry
  drawn in the axle's own axes. The wheelset node's own mesh is the axle shaft, and anything
  that turns with the axle without being part of a wheel (a gear, a small flywheel). All of it is at least
  0.1 m smaller in radius than the wheel, and clear of the wheels' travel ("Leave room", below): it
  does not slide. Give the wheelset no child nodes but those two. (An axle drawn in more than one
  finish is loaded as a mesh for each finish under the wheelset node; the check allows for those.)
- With `generators/pack.mjs`, geometry goes into the node made last, so for each axle:
  `node('wheelset_1', [0, .35, 1.7])`, draw the shaft; `node('wheelset_1_l', [0, 0, 0], 'wheelset_1')`,
  draw the +X wheel; `node('wheelset_1_r', [0, 0, 0], 'wheelset_1')`, draw the -X wheel.
- **Other parts that move in with the wheels** (guide wheels and their arms) are listed in
  `gaugeParts`; leave it out if there are none. Each entry has three fields and no others: `node`, a direct child of the
  root with no rotation and unit scale, holding what moves and nothing that stays; `side`, `"l"`
  or `"r"`, the side it is on; and `zM`, where it is along the vehicle, by which the engine times it (within the vehicle's length):
  for a guide wheel on an arm the centre of the wheel, not the arm's pivot, so that the wheel moves in
  as it passes along the strip. Each part has a node name of its own, listed once; a
  part on both sides is two nodes. A gauge part may be in a truck and may glow; it may not be a
  wheelset, be in `moving`, or be a crane's `slew` or `jib` or the `tip` node, and it does not turn as the vehicle rolls.
- **What the engine does:** on narrow gauge it holds each `_l` wheel and each `"l"` part 0.287 m
  towards -X from where it was built, and each `_r` wheel and `"r"` part 0.287 m towards +X. On a
  changer it moves each axle, and each gauge part, by its own place along the strip, so the
  leading ones go first. Nothing else moves: not the shaft, the frames, or a wheel's height. The wheelset
  node still turns with the distance run, its wheels with it. The lighter stand-in drawn beyond
  300 m stays at standard gauge.
- **Leave room.** The wheels and gauge parts travel through the 0.287 m inside where they are
  built: keep frames, axleboxes, springs, brake blocks and anything on the shaft wider than the
  hub's bore out of that path, or outside the wheels altogether, and check it in your own
  generator (`pack.mjs` does not). An arm that slides needs something still to slide in or on (a
  sleeve, a rail), so that it is not left hanging at either gauge: keep at least 0.15 m of the one
  inside the other at both gauges and all the way between, and a bore clear of its bar by 5 mm all
  round, measured to the flats of a bore drawn with few sides. The shaft must reach both
  hubs as built; at narrow gauge its bare ends stand out beyond the wheels, so finish them. With
  the usual wheel, whose innermost point is at |X| = 0.635, a gear on the shaft is clear inside |X| = 0.348.
- **Clear the changer.** It has two dark bars each side that stand above the rail top (Y = 0). The
  inner one guides the wheels: it is 0.06 m wide, its top at Y = 0.05, and its outer face runs 0.03 m
  inside the inner face of the usual wheel (|X| = 0.635 as built), going in with it all along the strip:
  its middle goes from |X| = 0.575 at the standard end to 0.288 at the narrow end, so over the strip it covers
  |X| 0.25 to 0.61. So below Y = 0.06 no part of a wheel may be nearer the middle than |X| = 0.635 as built. The outer
  one, a check rail, covers |X| 0.91 to 1.01 the whole way; its top is at Y = 0.12. Everything
  but the wheels stays at or above **Y = 0.10 wherever |X| is under 0.91, and Y = 0.13 where |X| is
  0.91 to 1.01**, both as built and at every place on its way in. That goes for guide wheels too: **a
  guide wheel may not touch the rail top**. It runs 0.10 m or more above it.
- No `rods` and no jackshaft: a rod would not follow a wheel that slides.
- Schema version `"1.5.0"` unless a newer rule applies. `gaugeParts` without `gaugesM` is refused.

`save` in `pack.mjs` checks the fields, the names, that each wheelset stands at `[0, radiusM, zM]`, that
wheelsets, wheels and gauge parts are unturned and unscaled, that each wheel and gauge part is on its own side, and the axle's
radius; a failure names the node or the field. A wheel's side is checked at every vertex; a gauge part's only by the middle of
its bounding box, so keep the whole of a part on its own side at both gauges yourself. It does **not** check, so look to these yourself:
the room for wheels and parts to travel, the heights over the changer, that a wheel's flange clears its inner bar, that a guide wheel is clear
of the rail, that the shaft reaches both hubs, that an arm has enough to slide in, that a sliding
bore clears its bar by 5 mm, or that no spoke or hub was left behind in the axle's mesh.

It also holds the wheels to the rails twice, as built and again with every sliding part moved in
0.287 m:

| | As built | Moved in |
|---|---|---|
| Vertices of the tyre at the rail top (Y = 0), each side, at \|X\| of | 0.665 and 0.77 | 0.378 and 0.483 |
| Below Y = 0 (down to -0.025): only flanges, within 0.025 m of \|X\| = | 0.65 | 0.363 |

So the usual wheel section, built at standard gauge, passes both. Every vertex of an `_l` wheel must
be at X greater than 0.287 as built, and of an `_r` wheel at X less than -0.287 (at 0.287 itself it is refused), or the
two would meet when moved in. The bounding box in the manifest is taken as built.

### Machine parts (propellers, fans, pulleys, levers)

A node that moves with the engine's machine state rather than with the wheels is a machine part,
listed in the `moving` array of the `train` block:

```json
"moving": [
  { "node": "propeller", "kind": "spin", "axis": "z", "by": "revs", "perMin": 900 },
  { "node": "lever", "kind": "slide", "axis": "x", "by": "throttle", "travelM": 0.2 }
]
```

- `kind` is one of:
  - `"spin"`: the node turns about its axis, `perMin` turns a minute at state 1. It takes an
    optional starting `phase` in degrees, as a scene prop's spin does.
  - `"rock"`: the node turns to and fro, `swing` degrees either side of as built, `perMin`
    swings a minute, optional `phase` degrees: where in its stroke it starts.
  - `"slide"`: the node slides along its axis. With `travelM` it sits `travelM × state` along
    the axis; with `perMin` and `swing` (metres) it goes to and fro as a scene prop's does.
- `axis` is `"x"`, `"y"` or `"z"`. `by` is the machine state that moves it:
  - `"revs"`: how fast the prime mover turns, which depends on the engine's drive. In a `prop`
    engine it idles at 0.25 and follows the regulator; in a `turbine` it is the road speed over
    the engine's own top speed (not overdrive's), 0 at a stand, 1 at top speed and above,
    smoothed by 0.3 s and running down after a derailment.
  - `"draught"`: fans and blowers; follows the regulator two seconds behind, 0.15 at a stand.
  - `"steam"`: steam at a turbine's blades; the regulator three seconds behind, starting at 0
    on a new engine. When the reverser moves or the train changes hands, the engine lowers it
    to the regulator: `steam` becomes the lesser of itself and the regulator (0 with the
    regulator shut), never raised.
  - `"pile"`: the heat an atomic engine's pile has raised. It rises a full twelve seconds and
    falls twenty seconds behind the regulator, from 0 on a new engine. Like `steam` it is
    stored: the engine lowers it to the regulator on a change of hands or of the reverser,
    never raising it.
  - `"rods"`: where an atomic engine's control rods stand. The regulator one second behind,
    from wherever they were left (not stored: no change of hands drops them).
  - `"spin"`: how fast a `gyro` engine's flywheel turns. It starts at 1 (wound up). The
    regulator runs it down towards `1 - 0.85 × regulator` over about 16 s; with the regulator
    shut its boiler winds it up again over 25 s, and the brake, at more than a walking pace,
    over 5 s. Off the rails it runs down to nothing.
  - `"throttle"`: the regulator itself.
- A moving node is a direct child of the scene root with no rotation and unit scale, its origin
  on its axis. It may be listed in a truck: it swings with the truck and keeps its own motion.
  It may not be a wheelset, rod, crosshead, link, crane or tipping node, or a gauge part.
- The model's bounding box is taken as built, so build a propeller with a blade upright and keep
  the whole swept circle inside the loading gauge; a still part must not cross the swept circle.
- These fields need `"schemaVersion": "1.2.0"`.
- A part moved `by` `"pile"`, `"rods"` or `"spin"` needs `"1.4.0"`. A `glows` list (below) also needs
  `"1.4.0"`, even when the list is empty. A part moved `by` `"steam"` needs
  `"1.3.0"`, which also covers a jackshaft (see "Wheels and rods"). Where several rules could
  apply, the newest wins: 1.6.0 (`lamps`) over 1.5.0 (`gaugesM`: "Wheels that change gauge") over 1.4.0 over 1.3.0 over 1.2.0 over 1.1.0 over 1.0.0, and each says
  nothing about the fields below it.

### Materials that glow with the machine (ports, cooling fins)

A root group whose materials should light with the engine's machine state — a port face, the hot
edge of a bank of cooling fins — is listed in the `glows` array of the `train` block:

```json
"glows": [
  { "node": "port_1", "by": "pile", "colour": "#14b84c", "halo": 0.9 },
  { "node": "fins", "by": "pile", "colour": "#902411", "above": 0.6 }
]
```

- `node` names a **direct child of the scene root**, unique in the list, carrying at least one
  mesh (descendants included). Everything under it is lit. It may also be a `moving` node: a
  glow leaves the node's transform alone, so the two coexist. Every material on its meshes must
  have an emissive property (a PBR finish, not a plain unlit basic material). Batch nothing you
  do not want lit together: a glow lights every mesh under its node.
- `by` is the machine state (or `"throttle"`) that drives it: `"spin"`, `"revs"`, `"draught"`, `"steam"`,
  `"pile"`, `"rods"` or `"throttle"` (see "Machine parts" above).
- `colour` is the sRGB colour to emit, written `#rrggbb`.
- With state `x`, the brightness is a linear ramp from `above` to 1: `level = clamp((x - above) /
  (1 - above), 0, 1)`. `above` is optional, default 0, and must be a finite number in [0, 1):
  0.6 keeps fins dark until the pile is past 0.6 and full at 1.
- `halo` is optional, absent by default: a finite positive radius in metres. A glow with a halo
  adds one soft additive sprite per mesh of the node at night, centred on the mesh's local
  bounding-sphere centre and twice the radius across, fading to nothing by day. It is one halo
  per mesh (a multi-material mesh still has one), not per material or per group; it lights
  nothing and is drawn only with the full model, not on the distant stand-in. In the stand-in
  the glow node's meshes keep their own cloned, name-cleared materials and stay dark: a stand-in
  shows no glow and no halo, and an unlisted `Molten` mesh there is still treated as Molten.
- Only these five fields are allowed on a glow entry: `node`, `by`, `colour`, `above` and
  `halo`. An unknown key (for example `sprites`) is refused by the pack check, naming the key.
- The engine **owns** the glow materials: for every listed node, on each vehicle, it clones the
  materials on the meshes under that node (per target and per vehicle), so other meshes sharing
  the original material, another vehicle of the same pack and the pack's source material are
  untouched. It clears the clones' names, sets their emissive colour once and sets
  emissiveIntensity every frame to `level`. Because the clones have no name, Sky's dusk rules
  do not also turn them up as `Glass`, `Lamp glass` or `Molten`; keep using those finishes
  (2 for cab windows, 4 for headlamps, 5 for fire and hot metal) where the clock should light
  them. A glow's face emission is independent of the clock; only its optional halo follows
  darkness.
- `glows` needs `"schemaVersion": "1.4.0"`, even when it is an empty list (see the precedence
  under "Machine parts").

### Worked example: the atomic 6-8-6 Radium Queen (`train-loco-atomic`)

The actual manifest (`packs/train-loco-atomic/manifest.json`, schema 1.6.0) shows every one of
these features together:

```json
"moving": [
  { "node": "control_rods", "kind": "slide", "axis": "y", "by": "rods", "travelM": 0.6 },
  { "node": "governor", "kind": "spin", "axis": "y", "by": "pile", "perMin": 120 }
],
"glows": [
  { "node": "port_1", "by": "pile", "colour": "#14b84c", "halo": 0.9 },
  { "node": "fins", "by": "pile", "colour": "#902411", "above": 0.6 }
],
"exhausts": [
  { "type": "safety", "positionM": [0, 4.18, -1.58] },
  { "type": "wisp", "positionM": [1.31, 3.38, 5.1] }
]
```

- `control_rods` and `governor` are direct children of the scene root. `control_rods` slides up
  its `y` by `travelM` 0.6 at state 1 (`by: "rods"`); `governor` spins about `y` at 120 turns a
  minute at state 1 (`by: "pile"`). Both states are 0 on a new engine.
- The manifest actually lists eight port glows, `port_1` through `port_8`, four a side, each its own direct root child with its own mesh (all eight share one material in the GLB; the
  loader makes each its own): `by: "pile"`, green `#14b84c`, the
  default `above` 0 (so a cold pile leaves them dark; a pile of 0.5 gives half brightness) and
  optional `halo: 0.9` (one soft sprite per mesh at night, 1.8 m across, fading to nothing by
  day and lighting nothing). `fins` is one direct root child, `by: "pile"`, `#902411`, `above:
  0.6`, with no halo: below or at 0.6 it is dark, at pile 0.8 it is half lit, at 1 full.
- The glow faces use `Paint and masonry` (0) and the fins `Iron` (1), while the cab slits are
  `Glass` (2) and the headlamp `Lamp glass` (4); there is no `Molten` (5) or baked emission on
  the machine-lit nodes. The engine clones each target's materials per vehicle and clears the
  clones' names, so these lights are independent of Sky's dusk rules and of other engines: the
  faces are lit by day and dark when pile is 0, and only the optional halo follows darkness.
- There is no chimney, so there are only the two outlets `safety` and `wisp`: no `steam`,
  `plume`, `gush` or `diesel`. The connecting rods supply the cylinder drain cocks; the
  beat-bearing drone's ordinary exhaust is muffled by condensation. `safety` receives the white
  jet whenever the boiler blows off, the pile lifts the valves or dropped pile steam vents;
  `wisp` is the lazy plume over the fins at a stand or on the move.
- Its four rods all name `wheelset_5` with `radiusM: 0.9`, and its roster `facts.driverMm` is
  1800, so `facts.driverMm / 2000 === 0.9`: the voice render page checks only the first rod of a
  driven engine: its stand-in wheel takes that rod's wheelset radius from the manifest when there
  is one (`rodRadiusM`), and `facts.driverMm / 2000` is the fallback and what the expected beat
  rate is worked out from. Keep the manifest wheel
  and roster facts equal, and list the wheelset in every rod entry that uses it.

### Driving lamps and seats (every new engine)

Every new engine gets at least one working forward driving lamp and seats for people later
(`memory/night-driving-lights.md`). In the `train` block, list every forward driving lamp.
Omit the field on an existing engine without forward lamps. It can still show windows, fire and a tail.
A waiting engine is wholly dark until first movement or the player opens the regulator.
A shed engine shows windows and fire only until followed or sent out. At runtime
`train.lampsOut` darkens every vehicle, including windows, fire, lamp glass and halos.
It is a mission switch outside the pack. Use the named finishes above for these lights.
Even an empty `lamps` list needs `"schemaVersion": "1.6.0"`. Only the loader reads the old
`headlamp` field. The pack check refuses it.

```json
"lamps": [ { "at": [0, 1.663, 3.75], "kind": "arc", "sizeM": 0.322 } ],
"seats": [ { "at": [0.45, 1.25, 2.6], "faceDeg": 0, "role": "driver" },
           { "at": [-0.6, 1.25, 0.4], "faceDeg": 90, "role": "passenger" } ]
```

Model each drum or lantern with a face of `Lamp glass` (finish 4). Keep the beam clear of
the model and check it after dark (`time=22`). Give `at` as the centre of the glass face in
pack axes (three finite numbers in metres). Give its width as `sizeM` (0.05 to 1 m, default
0.25). Choose a `kind` (default `oil`) to suit the engine. A themed lamp may override
`colour` (`#rrggbb`) and `reachM` (greater than 0, at most 300 m). For a lamp carried by a swinging
truck, add `"truck": "front engine"` using the exact name from this vehicle's `trucks`.
Give `at` with the truck straight. The glow and beam turn with it. Omit `truck` for a
body lamp. An unknown name fails the pack check and the loader skips that lamp with a warning.
No other keys are allowed.

| Kind | Colour | Reach | Suits |
|---|---|---|---|
| `oil` | `#ffe2a8` | 60 m | Victorian and small works engines, a warm wavering flame |
| `acetylene` | `#f4ffe6` | 110 m | Turn-of-the-century engines, a greenish white flame |
| `electric` | `#fff0c8` | 150 m | Later steam and turbine engines, a warm white bulb |
| `arc` | `#dfe9ff` | 180 m | Engines like Brass Halcyon, a flickering carbon arc |
| `sealed` | `#ffffff` | 220 m | Diesels and modern units, a steady white beam |

- `seats`: one entry for each seat modelled, for figures to be sat in later (the engine does
  nothing with them yet). `at` is the middle of the seat's cushion top in the pack's axes;
  `faceDeg` the way the sitter faces, 0 forward (+Z), 90 to the right-hand side (−X), 180
  backward; `role` `"driver"` (one at most, with a clear view forward through glass) or
  `"passenger"`. Model each seat (cushion about 0.45 m square, its top 0.42 to 0.48 m above
  the floor, a back behind it) with 1.0 m of clear room above the cushion and 0.45 m of leg
  room in front, so a seated figure 1.35 m from cushion to crown fits inside the body.

(The pack writer's `Glass` is opaque. A body meant to be seen into makes its own glass
transparent in the GLB, keeping the finish's name, as `generators/train-loco-gyro.mjs` does. A
fixed guide wheel that is only ornament keeps 0.10 m clear of the rail, as a jackshaft does.
`Lamp glass` glows one warm colour whatever its paint: a red tail lamp is red glass, warmly lit.)

### Parts that swing on curves (bogies, pony trucks, tenders)

The line has tight curves: down to 30 m radius. A vehicle built as one rigid block rides off the
rails on them, so say which parts follow the track by themselves.

- `"restsOnZM": [front, rear]` (in `train`): the two Z positions where the **main body** is
  carried on the track. The engine puts exactly those two points on the track centreline.
  A bogie vehicle rests on its bogie centres. A steam locomotive rests on its first and last
  **coupled (driving) axles**, so the drivers stay on the rails. An articulated locomotive whose
  drivers are all in separate engine units (a Garratt) rests on the two pivot centres, and each
  engine unit is a truck resting on its own first and last coupled axles. If omitted the engine
  guesses.
- `"trucks"` (in `train`): each entry is a group of nodes that moves as one rigid piece, apart
  from the main body, riding on the track at its own two points:

```json
"trucks": [
  { "name": "front bogie", "restsOnZM": [9.65, 7.44], "nodes": ["bogie_front", "wheelset_1", "wheelset_2"] },
  { "name": "trailing axle", "restsOnZM": [-2.15, -2.15], "nodes": ["truck_trailing", "wheelset_6"] },
  { "name": "tender", "restsOnZM": [-5.75, -9.49], "nodes": ["tender"] },
  { "name": "tender front bogie", "restsOnZM": [-4.98, -6.52], "nodes": ["tender_bogie_front", "wheelset_7", "wheelset_8"] },
  { "name": "tender rear bogie", "restsOnZM": [-8.72, -10.26], "nodes": ["tender_bogie_rear", "wheelset_9", "wheelset_10"] }
]
```

- A truck's `restsOnZM` is `[front, rear]` in pack space as built, with `front >= rear`. For an
  ordinary truck both numbers must be the Z of a wheelset: a bogie's outer axles; the same Z
  twice for a single axle (it then follows the track's direction at that point); a tender's
  bogie centres. An ordinary truck must own every wheelset whose Z lies in its span and no
  others.
- A truck whose two `restsOnZM` are different, and each equals (within 1e-6 m) the midpoint of
  another truck's `restsOnZM` where that other truck owns at least one wheelset, is a carried
  body (a tender, the span bolster of a multi-bogie wagon): it owns no wheelsets itself. Its
  carrying trucks (a tender's own bogies, for example) are separate trucks, listed like any
  other.
- The engine moves every node of a truck by the same turn about a vertical axis plus a sideways
  shift, so that the truck's two points sit on the track. It never tilts or lifts anything.
- Every node named in a truck must be a direct child of the scene root with no rotation and unit
  scale (the same rule as wheelsets and rods, with the same exception for the built angle of a
  connecting or rocking rod). A node belongs to at most one truck. Nodes in no
  truck are the main body. Wheelsets and rods that belong to a truck are listed in it and still
  spin and move as described above. A wheelset goes in the truck whose own axles it is: the
  wheels under a tender belong to the tender's bogies, not to the tender body that spans them.
- Put the frames, springs and axleboxes of a bogie in the bogie's node, not in the main body.
- Leave room to swing. A truck's sideways displacement under the body depends on how far its
  axles overhang the truck's supports, the support span and the curve radius (a bogie turns
  several degrees on a curve and a longer truck turns further), so measure the actual swept
  clearance of the pack's own geometry rather than trusting one figure. As a layout guide for
  the Radium Queen's 6-8-6 (supports at the first and last coupled axle, trucks at the outer
  axles of each triple), the estimated displacement is:

  | Absolute Z | R144, 41.328 m | R104, 29.848 m |
  |---|---|---|
  | 6.4 m, inner | 0.39 m | 0.54 m |
  | 8.0 m, centre | 0.67 m | 0.92 m |
  | 9.6 m, outer | 1.01 m | 1.39 m |

  Keep 0.15 m clear around a truck on R144 and wider curves as the usual requirement; for the
  Queen the required minimum clearance is 0.05 m on R104 and 0.15 m on R144, and the measured
  clearance is 0.176 m on both, with no intersection on either curve. A tender turns up to 25 degrees against the engine: keep 0.15 m
  clear around a truck, and nothing rigid bridging the gap between engine and tender (a drawbar
  or fall plate belongs to one of them and may overlap the other loosely).
  A pipe, trunk or hose that runs from the engine to the tender is made as two separate sections, one
  carried by each, with an open gap between their ends wide enough for the swing on the tightest
  curve (a pair of bellows or flanged ends facing each other reads well): the engine cannot bend a
  hose, so a gap shows on straight track.
  `bogieCentresZM` is not read by the engine. For a locomotive and tender in one pack give, as the
  Pacific's generator does, the centre of the leading bogie and the middle of the tender.
- These fields need `"schemaVersion": "1.1.0"`; a pack with none of them may stay on 1.0.0.

### Load

`"load": "<node>"` (optional, a wagon) names one node, a direct child of the root, that holds
everything the wagon carries (ore, coils, the iron in a ladle) and nothing of the wagon itself.
The engine draws it for now; later it may hide it for an empty wagon, so the wagon must be
whole without it (a floor under the heap, an inside to the hopper). An exhaust that belongs
to the load (fumes off hot iron) stays in `exhausts`. `saveWagon` in `wagon-parts.mjs`
drops fields it does not know: such a wagon calls `save` in `pack.mjs` itself.

### Tipping

```json
"tip": { "node": "pot", "maxDeg": 100, "rimM": [0.95, 1.25] }
```

A wagon whose pot tips (a slag pot). `node` is a direct child of the root with its origin on
the trunnion axis, which runs along Z; it holds everything that turns, the `load` node too
(then a child of it). The engine turns it about its own Z by up to `maxDeg` degrees, to either
side: it must clear everything outside it through the whole swing both ways, and look right
turned over (a closed bottom, an inside). `rimM` is the mouth's radius and its height above the
node's origin: the pour starts at the low point of the turned rim. Needs schema 1.1.0.

It tips at a stop whose layout entry says `"tips": "left"` or `"right"` (of the way trains run):
each pot in turn goes over in 5 s, pours for 6 s (the engine draws the stream and its fume, and a glowing run down whatever surface the stop's model has on that side, out to 28 m from the track: give a tip a face there for it to run on)
and comes back, one starting every 2.5 s, and the train stands until they are all upright.
The load is hidden once poured and shown again at the train's next call anywhere else.
`_call` and `_tip` in `src/train.js` must agree with this section.

### Exhaust

```json
"exhausts": [ { "type": "steam", "positionM": [0, 4.4, 8.9] } ]
```

`positionM` is where the smoke leaves, in pack space: the centre of the chimney top (or of a
diesel's exhaust stack). The engine draws the smoke; never model it. The types are:

- `steam`: puffs twice per cylinder (four times for two cylinders: the engine's roster entry
  says how many, and two is assumed without one) per turn of every wheelset that a `connecting`
  rod turns, so the two engine units of a Garratt each beat for themselves; with no connecting
  rod, of the first wheelset named in `rods` or else the first wheelset; with no wheelset it
  emits a steady stream.
- `diesel`: a dark stream.
- `wisp`: a lazy plume at any speed, not tied to the wheels: fumes from a load, a hot slag pot.
- `safety`: the top of the safety valves (one entry at the middle of a pair or row). The engine
  draws a white jet straight up from it while any of three independent sources is open: the
  boiler blows off under its own pressure (after hard work, and now and then at a stand); an
  atomic engine's pile outruns its regulator by more than 0.3 (by hand at once, even braking;
  under the auto-driver only with the brake clear before and after driving, and then for at
  least one second from opening); or steam dropped from the pile on a change of hands or of the
  reverser is still going up (half a second plus two seconds for every unit of pile lost,
  overlapping losses keeping the later expiry). One source never latches another; a wreck
  closes the pile and vent sources at once, and a change of hands on a wreck drops the pile
  silently (no vent). Model the valves; a steam locomotive should have this entry.
- `plume`: the steady stream of an engine whose machine has a draught (a turbine's chimney, say):
  its strength follows the machine's draught state, and it drifts with the vehicle. Below a
  draught of 0.02 it emits nothing. A turbine has a chimney `plume` and no `steam` entry.
- `gush`: the low white cloud at the gear case while the drain cocks are open after a stand,
  thrown to one side and the other.

Cylinder drain cocks need no entry: the engine finds each cylinder from its `connecting` rod's
`crosshead` (the cylinder lies beyond the crosshead, away from the axle) and blows steam out
low down beside it for the first 30 m after a long stand. So give every connecting rod its
`crosshead`, with the crosshead node's origin on the piston rod's centre line.

### Cranes

A breakdown crane is a train pack with two more moving parts, named in `train.crane`:

```json
"crane": { "slew": "<node name>", "jib": "<node name>" }
```

- `slew` is everything that turns: cab, boiler, counterweight, and the jib as its child. Its
  origin is on the turning centre. The engine turns it about +Y: 0 is travelling position with
  the jib pointing forward (+Z) along the vehicle; a positive angle swings the jib to the left
  (+X), and the engine uses plus and minus 90 degrees.
- `jib` is a child of `slew` with its origin at the jib's foot pin. Model it lying along +Z,
  lowered for travel. The engine sets `jib.rotation.x = -lift` with `lift` from 0 to 0.55 rad,
  so the tip rises. Hook, block and ropes are children of the jib and simply go with it.
- Keep both nodes out of `trucks` and `wheelsets`. Keep the jib, lowered and forward, inside
  the buffers: `lengthM` is over buffers and the bounding box must match it. (The engine couples
  a wagon behind the crane, not in front.) In `generators/pack.mjs`, `node(name, translation,
  parent)` makes a child node; use it to make the jib a child of the slew.
- The default line expects the id `train-crane-steam`, a self-propelled steam crane, with
  `"service": "breakdown"`.
- The engine does not move exhausts with the slew: `exhausts` positions stay where they are as
  built. Put the crane's chimney on or within about 0.5 m of the slewing centre so its smoke
  stays near it whichever way the crane is turned.

## kind: "stop" (a station or depot the train halts at)

- Origin on the track centreline at rail-top, at the middle of the stopping place.
- The track corridor must stay clear: nothing inside |X| < 1.75 below Y = 5.0
  (platform edges start at |X| >= 1.75; platform surface about Y = 0.76).
- A stop may roof the track (a train shed, a footbridge): nothing over a track below Y = 6.0.
  Where the brief says a second track runs beside the stop it gives that track's centreline X,
  and the same corridor applies about it. The stop check in `generators/pack.mjs` knows neither:
  it holds the whole model to the platform's side of the track at every height, and checks one
  track only. For such a stop, check both corridors in your own generator, through the
  insides of triangles and not only at their corners (see `generators/stop-steampunk-station.mjs`).
- No signal stands within `lengthM / 2 + 20` m of a stop's origin, so a shed need not leave room for one.
- Everything stands on ground at Y = -0.35 (the engine's ground level beside the track). A
  surfaced yard is a slab from Y = -0.35 up to about Y = -0.27, with everything standing on it.
- `lengthM` is the platform's length along Z; for a stop with no platform, the model's whole
  extent along Z. (The check in `pack.mjs` wants the whole model to be that long, so let the
  platform be the longest thing in a stop.)
- There is no clear glass: the Glass finish is opaque. Draw glazing as a pale blue-grey with its framing.
- `platformSide: "none"` or `"both"`: the corridor check in `generators/pack.mjs` only knows
  left and right. Run it for the side your buildings are on and check the other side in your
  own generator.
- There is no north: face glazing or doors whichever way suits the view from the track.
- `serves` is a suggestion: the layout that places the stop decides which trains call there.
  A stop may stand on a siding with another track 16 studs (4.6 m) away on one side; the
  layout's author must put its buildings on the clear side.

```json
{
  "schemaVersion": "1.0.0", "id": "<id>", "kind": "stop",
  "displayName": "...", "style": "authored", "units": "m",
  "coordinates": { "up": "+Y", "forward": "+Z", "handedness": "right" },
  "files": { "model": "model.glb" },
  "stop": {
    "type": "station | depot",
    "serves": ["passenger"],
    "lengthM": 0,
    "platformSide": "left | right | both | none",
    "extentM": { "min": [0, 0, 0], "max": [0, 0, 0] }
  },
  "provenance": { "sourceType": "generated", "generator": "generators/<id>.mjs", "input": "<the crude input>" }
}
```

Facing +Z with +Y up, the right-hand side is -X and the left-hand side is +X.

## kind: "scene" (a whole world: the line, its stops, the ground and the scenery)

A scene pack is the manifest, which describes the world, plus one `model.glb` holding the
scenery **props**. The engine builds the track from the layout, shapes the ground, and puts
copies of the props on it by the rules you give. Never model track, ground, sky, trains or stops.

### Props (the GLB)

- Each prop is one **direct child of the scene root**, named, with no rotation and unit scale.
  Its translation is ignored; build it around its own origin.
- A prop's origin is on the ground at the middle of its footprint: ground is Y = 0, the prop
  stands on it, and it may reach 0.5 m below so it still meets sloping ground.
- +Z is the prop's front. For props set along the track the engine turns +Z to face along the
  track, so a fence panel or a hedge runs along Z and a telegraph pole's arms run across X.
- Scattered props, and props used in `along` or `edges`, are drawn hundreds or thousands of
  times: at most 600 triangles each, and at most 2 materials each. Keep `along` props far
  lighter (a fence panel under 60 triangles, a pole under 150). Placed props (buildings and the like) may use up to 6,000 triangles.
  The whole GLB: at most 60k triangles, 8 materials, 10 MB.
  That is the only budget on the file: figures and other small placed props stood about many
  times (townsfolk, barrows, stalls) count towards it like anything else, at most 900 triangles each.
- Make a few variants of anything scattered in number (three or four trees, not one), so the
  result does not look stamped.

### Manifest

```json
{
  "schemaVersion": "1.0.0", "id": "<id>", "kind": "scene",
  "displayName": "...", "style": "authored", "units": "m",
  "coordinates": { "up": "+Y", "forward": "+Z", "handedness": "right" },
  "files": { "model": "model.glb" },
  "scene": {
    "layout": {
      "runs": [ { "pieces": "S16:start S16*39 SW144R:ashbyIn ..." }, { "from": "ashbyIn.branch", "pieces": "..." } ],
      "stops": [ { "id": "stop-country-station", "name": "Ashby Vale", "type": "station", "serves": ["passenger"], "at": "ashby" } ]
    },
    "terrain": { "reliefM": 28, "grass": "#6f9a55", "fields": ["#c9b765", "#8aa860", "#a58a52"], "fieldSizeM": 140 },
    "props": [ { "node": "tree_oak", "heightM": 11.5 } ],
    "scatter": [
      { "props": ["tree_oak", "tree_birch"], "count": 1400, "fromTrackM": [16, 900], "clump": 0.6,
        "scale": [0.8, 1.3], "on": "grass" }
    ],
    "edges": [ { "props": ["hedge", "hedge_wild"], "everyM": 12, "share": 0.7, "maxFromTrackM": 380 } ],
    "along": [
      { "prop": "telegraph_pole", "everyM": 55, "offsetM": 7.5, "side": "left" },
      { "prop": "fence_panel", "everyM": 3, "offsetM": 5.2, "side": "both" }
    ],
    "place": [
      { "prop": "farmhouse", "near": "thornfield", "alongM": 60, "offsetM": 48, "turnDeg": 90 }
    ]
  },
  "provenance": { "sourceType": "generated", "generator": "generators/<id>.mjs", "input": "<the crude input>" }
}
```

- `gates` (optional): `{ "hedge": [props], "wall": [props], "fill": prop, "fillM": 3 }`. Where a
  footpath passes through a field boundary of `edges` the piece in its way is left out; with
  `gates` the engine stands one of the `hedge` props there (one of `wall` where the piece left
  out was a wall), where the path crosses, and closes the rest of the gap each side with panels
  of `fill`, each `fillM` long. A gate prop runs along Z as a hedge does (a walker goes through
  along X) and fills 3.6 m. One gate to a crossing.
- `trails` (optional): footpaths, each `{ "name", "points": [[x, y], ...], "widthM": 1.6 }`, points on
  the plan in metres (x east, y north, from the middle of the land), smoothed by the engine. The
  engine lays a ribbon of beaten earth on the land, builds a stone footbridge wherever a path
  meets a river and a boarded foot crossing wherever one meets a railway (`src/trails.js`), shows
  the paths on the map and lets the player walk them (the Walking view). Let a path meet a
  railway only on the level, on plain track well clear of points, never in a yard or over a
  tunnel, and keep it out of lakes and well clear of a turntable and of buffers. Scenery gives way to a path (`buildScenery` in `src/scene.js`): nothing scattered stands within 3.5 m of one, and a hedge, a wall or a fence (the `along`, `edges` and country `fence` rules, and anything placed by hand whose name begins `hedge`, `wall`, `garden_wall` or `fence`) is left out where a path passes through it; other things placed by hand are left out only within 1.5 m. `places` (optional): `[{ "name", "kind", "at": [x, y] }]` are
  listed on the map (the inns). An entry of `place` may be set out by `"at": [x, y]` in place of
  `near`, with `turnDeg` the bearing its front faces, clockwise from north.
- `layout`: the line, in the layout format documented at the top of `src/layout.js`, built from
  the pieces in `src/pieces.js`. It may list points as `fast` (see that file): their diverging
  route leads to an outer line that only a train driven flat out takes, and as `rejoin` the
  points that lead back from it. A run may climb: `S16*70^26` rises over those 70 pieces to 26
  studs above the main line and stays there until the next `^` (`^0` comes back down). The
  engine carries raised track on a brick viaduct of its own (or, for a run given
  `"bank": true`, on an earth bank with sides falling at 1 in 1.6: a line over open country,
  never one that crosses another track or a river, and keep scenery 4 m plus 1.6 times its
  height from it), with a girder span over any track
  it crosses (a run given `"old": true` is long-disused track: the engine draws it rusted,
  turfed and overgrown, most of its fence gone, its signals relics with the arm hanging, limits
  it to 10 mph with a board at the way on, rocks whatever runs on it and puts off anything at
  more than 9.5 m/s; the points that join it to a running line belong to that line's run and
  stay sound; no train of the timetable should be routed over it; a run given `"limit": 4.5`
  posts a speed limit of its own over all of it, in metres a second, with a board where a train
  meets it), and the ground under it stays at the level of the main line: allow 6 m of
  height (21 studs or more) to cross another track, keep points on the level and stops off gradients (a stop may stand
  on raised track where it is level: see "A stop on raised track" below), and
  keep `place`d props 3.4 m clear of raised track (12 m of track on the level, as below).
  A siding ends with the piece `BUF` (buffer stops), the one end that need not join.
  `find: [{ "loco": <pack id>, "name", "at": <label>, "alongM", "facing" }]` leaves an engine to be found: in no list and on no map until a train the player is driving comes within 40 m of it (looking at it with a camera does not find it), and on shed at every start after that (its roster entry says `toFind: true`). Stand it where it can be driven away forwards.
  `standing: [{ "at": <label>, "alongM", "rake": [pack ids], "facing", "hidden", "gauge" }]` leaves wagons
  standing with their front `alongM` (default 0) beyond the label: real ones, that a train can couple.
  `"facing": -1` stands them against the way the line is laid; `"hidden": true` leaves them to be found:
  they are drawn, but the desk does not offer them until a train the player is driving comes within 40 m of them (looking at them with a camera does not find them; standing wagons are on no map and in no list, hidden or not); `"gauge": "narrow"` sets those that can
  change gauge narrow, on track that carries it. No part of them may be on points, a gauge changer, a crossing
  or a turntable, nor in a shunting yard (an entry that breaks this is left out with a warning). Where a train
  with its own driver runs, standing wagons stop it for good, so stand them in sidings; and coupling is at an
  engine's tail, so stand them where an engine can back on to them.
  `shunt: { "root": <label> }` makes a shunting yard of track you lay yourself: `root` labels
  its first piece, and everything beyond through facing points is the yard. A road ends in
  `BUF` (a siding) or, at most one, runs on into points that trail back into the line (the
  reception road, a loop off the line like a station loop). Give the sidings a lead of 60 m or
  more of plain track before the first of their own points, and, if there is a reception road,
  65 m or more between the root and the points where it parts from the sidings (the pilot draws
  back there with a 37 m cut, and must stay clear of the line). A stop with no `id`, `type`
  `"yard"` and `serves: ["trip"]` on the reception road, 30 m or more beyond those points and
  with 120 m of road beyond it, is where goods trains stand to exchange wagons. Yard track
  carries no blocks or signals; the engine supplies the pilot and wagons. `"pilot": false` makes a yard
  nobody works: no pilot is put in it, and its wagons stand until a train takes them. The sidings may be
  open at both ends: gather them through a second ladder of points, met heel first, into a
  headshunt, and name those points (`shunt: { "root", "far": [<labels>] }`; other points met
  heel first inside the yard, where a way in from another line joins a road, go in
  `"join": [<labels>]`; `"levers": true` gives the yard's own points levers the player can
  throw, which they otherwise have not); the headshunt
  ends in `BUF`, or runs on into the line, through points of its own if there are two ways out
  (list in `trail` any points on the line that lead in to it against its traffic);
  wagons then stand no nearer than 16 m to them. Sidings between two ladders seldom come out
  at whole studs: `SX<n>` is a straight n hundredths of a stud long (`SX541`), put in the
  middle of the siding, not next to the points. The trains that go there,
  after every third call at a stop of theirs, are those of service `freight`; `shunt` may name
  another (`"service": "steel"`).
  `trains: [{ "name", "service", "locos": [pack ids], "rake": [pack ids], "at": <label>, "alongM" }]`
  names the trains that run, the one the cameras open on first. `name` says what the train is for
  ("Ore train"; the engine's own name comes from its pack), `service` is matched against the
  `serves` of the stops, `locos` are tried in order until one loads, `rake` lists the vehicles
  behind it in order, and the train starts with its front `alongM` (default 0) beyond the start of
  the labelled piece. Start each on track of its own: no two in one block (plain line is cut into
  sections of about 450 m). Without `trains` the engine runs its own passenger and goods trains.
  The breakdown crane and the yard's pilot are extra, and not listed.
  A train may say `"facing": -1`: it is put on against the way its line was laid and runs that
  way. Two trains that meet head-on both wait at red for ever, so do this only on a line nothing
  else runs on by itself. A train may say `"waits": true`: it stands where it starts until the
  player takes its regulator; while driven it calls nowhere, and left to the auto-driver again it
  makes for the stop that serves its `service` (give it a service and a stop of its own:
  `"type": "park"` builds nothing; the stop may stand on a siding that ends in buffers, which no
  other train will enter), calls there and waits again, facing the way it came in.
  `"lines": "each-way"`: there is no outer line, so the breakdown crane and engines off shed do
  not keep to one (by default they do: fast points taken, rejoin points passed) but go as any
  train would; bring them home with `high` entries for `breakdown` and `light`.
  `escape` lists those `trail` points that stand on a line worked one way: a train under the
  player's hand that meets them toe first (it is running against the traffic) takes the branch,
  off on to the line worked either way.
  **A turntable the player works** is the piece `TT96`: 96 studs of straight track that turns end
  for end with the train standing wholly on it (27.5 m: one engine and its tender). Lay it in a
  (A stop with no pack is drawn as a plain stand-in; `"bare": true` on it draws nothing, where
  another stop's pack already has its platform: an island under one train shed.)
  siding with track or buffers beyond; give a stop on it `"offsetM": 13.8` so that an engine
  calling there stands on its middle. The auto-driver never turns it.
  **Lines each way.** Trains run the way a run is laid. A run with `"at": [x, y, degrees]` (studs)
  starts at a place of its own and joins nothing behind it: lay a second line the other way round
  for traffic the other way. Two lines may cross on the level where trains are slow:
  `"crossings": [["<label>", "<label>"]]`, each label a plain piece on one of the lines within
  80 m of where they cross, at 30 degrees or more, clear of points; the engine makes the
  crossing one block and signals each way in. There is no crossing piece.
  `"ways": { "<points>": { "straight": "<text>", "branch": "<text>" } }` says where a way leads
  on the driver's desk; `"lie": { "<points>": "branch" }` is how points lie before a train sets them. Points listed in `trail` are a way in only (the far end of a
  crossover on to a line worked either way): a train that meets them toe first keeps straight on.
  `grow: [[<main label>, <outer label>], [<main label>, <outer label>]]` says where the engine
  may cut the line and lay more in to grow a bigger world from a seed (`?world=<seed>`,
  `src/grow.js`): two places on opposite sides of the loop where the line runs opposite ways,
  each given by the last piece before the cut on the main line and on the outer line 16 studs
  to its left. Both lines must be plain there (no points within 30 pieces beyond the cut), and
  everything on the far side of the cut moves away, so nothing may bridge it: no run that
  starts on one side and ends on the other. The engine adds square corners, straights, halts
  (the layout's first station pack, with the scene's cottage, church and farm props if it has
  them by those names), hills, woods and lakes; a pack lists none of that.
  `yard: { "arrive": <label>, "depart": <label>, "stalls" }` asks for an engine shed: the labels
  are two `TTE` pieces, the ends of a road on shed (off facing points) and a road off shed
  (into trailing points). The turntable stands where their lines cross, which must be 48 studs
  beyond each end, or midway where the two face each other on one line 96 studs apart (a through
  shed; the fan is on the side away from the line, or the side of the road on shed that
  `"side": "left" | "right"` names). The engine builds it and that many shed roads (default 6),
  and levels the ground round its middle (56 m for the default road length). It may also say
  `"open"` (roads at each end of the fan with no roof, 0), `"road"` (length in studs, 112),
  `"roofFrom"` (metres up a road where the roof begins, 16) and `"look"` (`"plain"`, the default,
  or `"works"`; for now it changes only where an engine stands). See the default layout in `src/layout.js` for the
  R104 arrangement that does this, and keep the shed clear of stops, lakes, forests and props.
  `high: { "points": [...], "service": "freight", "every": 2 }` names points that lead to a line of its
  own, which trains of that service take after every `every`-th call (1: always; default 2). It
  may be a list of such entries, for several services or several lines. You need one only where
  the line has no stop of that service within 1,200 m of the points: left alone, a train takes
  whichever way at a set of points reaches the next stop it serves soonest, which finds any loop
  with its stop on it. `outerServices: ["ore", ...]` lists services that live on the outer line:
  their trains go straight on at `rejoin` points (everything else leaves the outer line there)
  and take `fast` points to reach it.
  **A stop on raised track:** allowed where the track is level (never on the climb). The
  engine's viaduct leaves a gap there as long as the stop's `lengthM` in the layout (give it:
  default 80 m), so the stop pack must carry the rails itself: a deck under the track across
  its whole length and legs down to the ground (or a solid bank under the track in place of
  deck and legs: `stop-slag-tip`; what holds the track up may fill the space under it, which the
  rule about keeping the track's corridor clear does not cover), which is the layout's raised height plus 0.35 m
  below the pack's rail-top. The viaduct's deck that meets each end is 5.8 m wide. The brief for such a pack gives that height. Every end must join: check it by compiling the layout in your
  generator (`import { compile } from '../src/layout.js'`) and failing if `open` or `misses` is
  not empty. The first piece must be labelled `start`; trains begin there. Each stop's `id` is a
  stop pack and `at` a label in the layout; put stations on a straight at least 140 m long.
  A line need not be square, and one with sides at odd headings looks better: such a loop
  does not close by counting pieces, so solve its straights to the stud with
  `generators/closing.mjs` (see `generators/scene-steelworks.mjs`), and run
  `node tools/check-layout.mjs <id>`, which also fails on tracks laid across each other.
  The whole layout must lie inside the land, 100 m or more from its edge: the land is 2,600 m
  square (so a layout of up to 2,400 m a side) unless `terrain.sizeM` says otherwise.
- `terrain`: the ground is level beside the track and rolls into hills further away.
  `reliefM` is roughly the height of the biggest hills. `grass` is the base colour. `fields` is
  a list of colours for a patchwork of fields about `fieldSizeM` across (leave it empty for
  open grassland).
  - `sizeM`: `[east-west, north-south]`, the size of the land in metres, centred on the middle
    of the layout (default `[2600, 2600]`). Leave it out unless the layout needs more: the
    counts in `scatter` are for the whole land, so they must grow with its area to look as
    full, and every square metre costs loading time. A grown world works out its own size.
  - `lakes`: sheets of water, each `{ "near": <layout label>, "alongM", "offsetM", "radiusM" }`,
    set out from the line exactly as `place` is (below). The engine gives each a wavering
    outline of about that radius, sinks it in a hollow, lays a muddy strand round it and draws
    the water. Optional `depthM` (default 3). The ground is reshaped out to 1.8 times the
    radius, so keep the centre at least `1.8 × radiusM` m from every track and stop, and
    lakes clear of each other. Use a radius of 30 m or more: the ground is modelled every 10 m.
    The outline wavers by up to 30% of the radius, so the hollow can reach further than 1.8
    times it on one side: when something must stand near a lake, ask the engine
    (`makeGround(...).at(x, z)` in `src/world.js`) rather than trust the distance alone.
  - `towns`: built-up ground, each given the same way: the engine paints setts in place of
    grass and keeps fields, hedgerows and ordinary scatter out. It does not level the ground or
    draw streets: put a town beside a stop whose `clearM` in the layout is wide enough to hold
    it (the ground is level out to `clearM` from the stop), and stand its buildings with
    `place`. A town may overlap a stop but must stay clear of lakes and forests. Its outline
    wavers by up to 30% of `radiusM` like a lake's: the setts reach to where the engine's
    `town` figure is 1, and scatter is kept out a little beyond (to 1.1).
    A town may say what its ground is, `"ground"`: `"cinders"` (a works), `"gravel"`, `"yard"`
    (trodden earth), `"rubble"` (cinders, rust, weeds and pale rubble in patches: something
    abandoned), `"lawn"`, or `"none"` (nothing painted: it only keeps fields and scatter off, and
    may lie level), each in drifts and specks with a ragged edge; with none it is setts.
    `"level": true` lays the ground in it flat at the height the land has at its middle, the land
    round about coming to meet it over 45 m: for something big stood in open country (a works, a
    street), which would otherwise hang over a slope. May be set out by `"at": [x, y]` on the plan.
  - `forests`: woodland, each given the same way. The engine paints a forest floor and keeps
    fields, hedgerows and ordinary scatter out; fill it with `"on": "forest"` scatter rules.
    Keep the edge (centre less `1.2 × radiusM`) at least 40 m from every track.
  (A world grown by the engine places its own lakes, forests and hills with `"at": [x, y]`,
  metres on the layout's plan, in place of `near`. Packs use `near`.)
  - `rivers`: each `{ "points": [[x, y], ...], "widthM": 24, "depthM": 2.2 }`: the middle of the
    river as points on the layout's plan in metres (there is no `near` form yet; a grown world
    makes its own), which the engine smooths into a curve. Keep points about 30 m apart and
    no bend tighter than 35 m radius, and `widthM` 20 or more (the ground has a corner only
    every 10 m). The engine digs the channel, with banks at 1 in 2.4, and lays the water: it
    keeps to the general level of the land (cutting through rises, banked up over dips,
    nowhere steeper than 1 in 66) and is 3.6 m below the rails wherever a track is within
    40 m. A track that crosses is carried on an iron truss bridge the engine builds
    (`src/bridge.js`: a pier for every 40 m), fences and signals kept off it. Cross only
    plain level straight track, about square on, with no points, stop, hill or raised track
    within 70 m, and keep the river 75 m from all other track. A river that starts or ends
    inside a lake gives the lake its level.
  - `countries`: patches of another kind of country, each `{ "kind": "dry", "at": [x, y],
    "radiusM", "ground": ["#...", "#..."] }`, the outline wavering like a lake's. Inside, the
    ground is painted in the two colours, and fields, hedgerows and the scene's ordinary
    scatter are kept out; only rules with `"on": "<kind>"` land there. `kind` is any
    one word (`"dry"`, `"cinder"`) but the values `on` already has. A country may have a
    wall or fence round it: `"fence": "<prop of the scene's own>"`, a panel `"fenceM"` long
    (default 6) with its length along +Z; the engine sets panels round the outline, leaves gaps
    at tracks, stops and water, and leaves the wall out where the outline runs inside another
    patch of the same kind. A grown world makes
    these from a kit (see `kind: "kit"`); a pack need not have any.
  - `hills`: single hills the line goes through, each `{ "near", "alongM", "offsetM", "radiusM",
    "heightM" }`: a round hill `heightM` high at its centre, falling away to nothing at
    `radiusM`, added on top of the engine's own landform. The track stays level: the engine
    digs a cutting through the hill (level for 5.5 m either side of each track, sides at 1 in
    1.2) and, wherever the hill stands more than 9 m over the rails, roofs it as a tunnel with
    brick portals; tracks less than 6 m apart share one bore. So a hill under about 9 m gives
    a cutting only, and a higher one a tunnel with a cutting at each end. Put a hill only over
    plain level track: no points, stops, raised track, yard or shed within its radius, and
    clear of lakes, towns and forests. The engine keeps signals 30 m clear of a tunnel and
    leaves `along` props out of it; scatter still lands on the hill.
    A hill may also say it is a mine: `"mine": { "name", "caverns": [{ "name", "near",
    "alongM", "lengthM", "halfM", "crownM", "lamp", "glow" }] }`. `name` is the mine's, and each
    cavern has its own `name`; `near` is a label of the layout and `alongM` how far past it
    (negative is short of it, and on the track only where the pieces before the label are
    straight: the place is found by running straight on back from the labelled piece) the cavern begins; `lengthM` is how long it is, `halfM` half its
    width, `crownM` the height of its roof; `lamp: true` (optional) says it is lit, and `glow`
    (optional, `"#rrggbb"`) the colour it glows. (A lit cavern's lamp
    burns at every hour, and `glow` puts veins of that colour in its walls. Give a cavern one or the other: with both, its lamp still burns at every hour, but no fitting is drawn, its light is the ore's colour and burns at the ore's strength (20 while the mine is dark, 180 while it is lit, where a lamp's is 60), and the halo round it, seen from the line, stays a lamp's amber.) A hill with `mine` may stand over points and
    over narrow-only and four-rail track, and still not over a stop, raised track, a yard or a
    shed. A mine has one mouth, on plain track, with no points within 15 m of it either way: all
    the narrow-only track of a mine is one section that holds one train, so a second mouth would
    let two trains in to stand facing each other. A cavern lies wholly where the hill stands at
    least 4 m over its `crownM`, and its `halfM` is no more than 1.2 times the hill's height over
    the track there, less 4.6 m (a hill of 13.7 m: 11.8 m), or the land comes up through its
    floor (the engine itself leaves out, with a warning, a cavern the hill does not cover by
    1 m). Two roads of a mine which do not meet at points keep either under one bore's width
    apart or at least 1.2 m of rock between them, or lie in one cavern.
- `props`: every prop node in the GLB, with its height (top to lowest point, including any
  part below ground). Nothing else in the GLB. The bounding-box check in "Before you hand back"
  means this height for a scene pack.
  **Moving parts and smoke** (for `place`d props only, and no more than a dozen copies of
  each): a prop's entry may add `"moving"` and `"smoke"`:

  ```json
  { "node": "mill_engine", "heightM": 7.2,
    "moving": [ { "node": "mill_engine_flywheel", "kind": "spin", "axis": "x", "perMin": 45 },
                { "node": "mill_engine_beam", "kind": "rock", "axis": "x", "perMin": 45, "swing": 12, "phase": 90 },
                { "node": "mill_engine_piston", "kind": "slide", "axis": "y", "perMin": 45, "swing": 0.5 } ],
    "smoke": [ { "at": [2.0, 14.5, -3.0], "perSecond": 1.5, "sizeM": 1.2, "shade": 0.3 } ] }
  ```

  - A moving node is a named descendant of the prop node (any depth), with no rotation and
    unit scale, its origin at the pivot (an axle centre, a beam's trunnion) or, for a slide,
    anywhere. Everything under it moves with it. A moving node may not be inside another.
    Node names are unique in the GLB, so prefix them with the prop's name.
  - With `p = 2π × perMin/60 × seconds + phase°`: `spin` turns the node by `p` about `axis`
    (`"x"`, `"y"` or `"z"`, the prop's own axes; right-handed, negative `perMin` for the other
    way); `rock` turns it by `swing` degrees × sin `p`; `slide` moves it `swing` metres × sin `p`
    along the axis. Parts of one machine share `perMin`, and `phase` sets them against each
    other: with a crank drawn at its node's +Z and spun about X, the crank pin is at height
    `−r sin p`, so a vertical rod on that pin slides on Y with `swing = −r` and the same
    phase. There are no linkages: a connecting rod can only spin, rock or slide, so hide what
    cannot be faked (a cased crank, a rod that rocks a little while its end is out of sight).
  - `smoke`: a chimney top, `at` in the prop's own coordinates (metres). `perSecond` puffs
    (2 or fewer), each starting `sizeM` across and drifting up and downwind; `shade` runs
    from 0 (black) to 1 (white steam). Six chimneys among a scene's own props at most, and
    three on a generated prop pack; a scene's `packs` may bring more (the steelworks has
    six, on three plant packs: about 15,000 triangles of puffs in a frame of 2.9 million,
    and no difference in drawing time that could be measured).
  - `"vents": [ { "at": [x, y, z], "dir": [x, y, z], "everyS": 30, "sizeM": 0.3 } ]`: a leak (a
    cracked pipe, a weeping joint, a safety valve). About every `everyS` seconds (15 or more;
    the engine varies it) it blows white steam for two seconds or so from `at`, along `dir`
    (the prop's own axes; up if left out), each puff starting `sizeM` across. Twenty vents in
    a scene at most, counting every copy of the prop. The player can turn chimneys and vents
    off (V), so nothing may depend on them.
- `scatter`: strew props over the country. `count` copies, each picked at random from `props` (so the split between them is only roughly
  even: budget triangles for the dearest), sunk 0.25 m into the ground, each
  turned at random and scaled within `scale`, no nearer the track than `fromTrackM[0]` and no
  further than `fromTrackM[1]`. `clump` runs from 0 (evenly spread) to 1 (tight woods with open
  land between). `on` is `"grass"`, `"fields"` or `"any"`: none of these puts anything in a forest or a lake.
  Three more values draw their spots from the terrain's forests and lakes and ignore `clump`:
  `"forest"` (inside a forest: about one tree to 60 m² reads as woodland), `"shore"` (the
  strand at the water's edge, from just inside the waterline to a few metres up the bank, so
  most spots are dry: reeds, a jetty) and `"water"` (afloat, well
  out from the bank; the prop's Y = 0 is the waterline). Any other word is the `kind` of one of
  `terrain.countries`: the rule draws its spots from the patches of that country and puts
  nothing anywhere else (nothing at all if the scene has none), in clumps about a quarter of the
  usual size. Nothing is scattered at a stop.
- `edges`: run a prop along the boundaries between fields (hedgerows, walls): one copy each
  `everyM` metres, which should be the prop's length along Z, turned to follow the boundary.
  `share` (0 to 1) is how many of the boundaries get one; `maxFromTrackM` keeps them to land
  near the line, since every copy costs triangles. Needs `terrain.fields`. Do not scatter
  hedges or walls at random: they only look right on a boundary.
- `along`: repeat a prop beside every track, one each `everyM` metres, `offsetM` from the track
  centreline, on the `left`, `right` or `both` sides (facing the way the layout was laid). The
  engine leaves gaps at stops and wherever another track is in the way. Keep `offsetM` at least
  4.5: the track corridor must stay clear.
- `place`: stand one prop (sunk 0.15 m into the ground, so give wheels, feet and small things
  that much footing) at a spot given from a layout label: `alongM` further along the run
  from that label, `offsetM` to the side (positive is the right-hand side, so a station's
  platform side; negative the left), turned `turnDeg` about the vertical from facing along the
  track (positive turns it to the left, anticlockwise seen from above). Keep every part of a placed prop at least 12 m from any track, and clear of the stop itself
  (read the stop pack's `extentM`; the country station reaches about 18.5 m from the track on
  its platform side).

## kind: "kit" (the scenery of one kind of country)

A world grown from a seed (`?world=`, `src/grow.js`) may give part of its new land a
different kind of country: dry land, say, where the scene's own trees, fields and hedges
would be wrong. A kit is the scenery for one such country: a GLB of props and the rules for
strewing them. It has no layout, stops or terrain of its own, and the engine decides where
the country lies and how big it is.

The GLB follows "Props (the GLB)" under `kind: "scene"` exactly (one named direct child of the
root per prop, origin on the ground at the middle of the footprint, +Z the front, the same
limits for each prop), with its own budget for the whole file: 45k triangles, 6 materials,
8 MB. Prop names must not be ones the default scene uses (see `packs/scene-ashby-vale/manifest.json`).

```json
{
  "schemaVersion": "1.0.0", "id": "kit-<name>", "kind": "kit",
  "displayName": "...", "style": "authored", "units": "m",
  "coordinates": { "up": "+Y", "forward": "+Z", "handedness": "right" },
  "files": { "model": "model.glb" },
  "kit": {
    "country": "dry",
    "ground": ["#c8a878", "#b9925f"],
    "props": [ { "node": "cactus_tall", "heightM": 6.2 } ],
    "scatter": [ { "props": ["cactus_tall", "cactus_arms"], "perKm2": 260, "fromTrackM": [14, 900], "clump": 0.5, "scale": [0.8, 1.3] } ],
    "hamlet": { "houses": ["adobe_low", "adobe_long"], "landmark": ["mission"], "yard": ["water_tower", "windpump"], "small": ["well", "cart"] }
  }
}
```

- `country`: the kind of country, one word. `"dry"` is the only one the engine grows so far.
- `ground`: two colours the engine blends and speckles for the bare ground there, in place of
  the scene's grass and fields.
- `props`: as a scene's `props`, with `moving` and `smoke` if any ("Moving parts and smoke").
- `scatter`: as a scene's `scatter`, but with `perKm2` (copies to a square kilometre of that
  country; the engine works out the count) in place of `count`, and no `on`: everything lands
  in that country and nowhere else. Keep the whole to about 3,500 copies and 900k triangles
  a square kilometre (1,500 copies looked empty beside the line), most of it small and cheap.
- `hamlet`: what stands by a halt in that country, where the engine would put the scene's
  cottages, church and farm. `houses`: three to six are set in a row 36 to 41 m from the
  track, fronts (+Z) towards it. `landmark`: one, at one end of the row, in about half the
  hamlets. `yard`: one or two big things 60 to 70 m back. `small`: a few stood between.
  Every list needs at least one name.

## kind: "prop" (a big thing stood in a scene as a pack of its own)

Two sorts. **A generated plant** (a blast furnace, a power station: anything too big for a
scene's own model): build it with `generators/pack.mjs` and
`save(id, displayName, input, { prop: true, moving: [...], smoke: [...], vents: [...] })`.
One GLB, at most 40,000 triangles, 8 materials and 10 MB. Origin on the ground at the middle
of the footprint, +Z the front, ground at Y = 0; it stands exactly on the ground (not sunk)
and may reach 0.5 m below so it meets ground that is not quite level (`finish` in
`generators/plant-parts.mjs` demands a lowest point of exactly 0 and a footprint the same each
side of the origin: a plant with a base that goes below ground calls `save` itself and makes
`finish`'s checks its own, as `plant-cotton-mill.mjs` does). A plant in open country brings its
own ground, a thin base under all of it, and the scene lays the land level for it (a town with
`"level": true`). Rails that are part of a ruin (an old siding, rusted and half buried) may be
modelled, well inside the footprint, where they cannot be taken for the line (or beyond the buffer stop of
a real siding, as the dead engine's few yards in `plant-derelict-works`). The helper works out
`lengthM` (along Z), `widthM` (along X), `heightM` and `extentM` and writes them under
`"prop"`. `moving`, `smoke` and `vents` are exactly as for a scene's props ("Moving parts
and smoke": spin, rock, slide; chimney tops; leaks), in the pack's own axes, and the same
rules hold for the moving nodes (named with `node(name, translation, parent)`, origin at the
pivot, no rotation, not inside one another). Smoke and steam can be switched off by the
player, so the plant must look whole without them. Keep everything 6.0 m clear above any
track the brief says passes through or under it.

**A third-party model** is not generated: a model imported with `tools/blend-to-glb.py`, its manifest written by hand
(`"prop": { "lengthM", "widthM", "heightM" }`: length along the model's X, width along Z,
height the highest any part reaches while it moves; and the licence under `provenance`).
Origin on the ground at the middle of the footprint, and the model stands exactly on the
ground (it is not sunk 0.15 m as `place`d props are); every animation in the GLB is played
in a loop. `"afloat": true` under `"prop"` is for a boat: where there is water the origin is
put at the water's surface instead (so build it with its waterline at Y = 0:
`tools/import-prop.mjs --sink`). A model that is not rigged goes through `tools/slim-glb.py`
and `tools/import-prop.mjs` instead of `tools/blend-to-glb.py`.
A scene stands copies about with `"packs": [ { "pack": <id>, "near", "alongM", "offsetM",
"turnDeg", "scale" } ]`, set out as `place` is (by `near`, or by `"at": [x, y]` on the plan with `turnDeg` the bearing its +Z front faces, clockwise from north). An entry by `near` may say `"onLine": true`: the pack is built round the track at that label and stands on it, +Z the way the run is laid (a works a line runs through: `plant-derelict-works` on Thornfield's disused line; without it a pack within 3.5 m of a track is left out). Such a pack keeps clear of every track through it from 0.03 m to 6 m above its ground, 2.4 m each side of a centre line, keeps its ground flat there, and checks so in its generator. An entry may say what the thing sounds like, `"sound": "roar"` (a furnace), `"clatter"` (a rolling mill) or `"hum"` (a power station): the engine plays it round where the copy stands, at the player's level. They are drawn one by one, not instanced: a
few copies only. A scene generator may list them but must not alter them.

A scene may string wires between towers it has stood (pylons, of its own model or a prop pack):
`"wires": [ { "towers": [ { "near", "alongM", "offsetM", "turnDeg" }, ... ], "fixings": [[acrossM,
upM], ...], "sagAt100M": 2.6 } ]`. The towers are in order and set out as `place` is (give each
the same place and turn as the tower itself); a fixing is where a conductor is held, across the
tower's X from its middle and up from the ground. The engine draws one thin line for each fixing
from every tower to the next, sagging by `sagAt100M` on a span of 100 m and as the square of
the span otherwise.

## Before you hand back

Re-read your GLB from disk and check, in a script, that: it parses; the bounding box matches the
manifest; nothing breaks the clearance rules above; triangle and material counts are in budget.
For a vehicle with `gaugesM`, check your own clearances twice: as built, and with every `_l`, `_r` and
gauge part moved 0.287 m towards X = 0.
Report the numbers. Do not start a browser or a server; the visual check is done separately.
  A negative `alongM` measures back along the labelled piece's own line, straight on past its
  end: it does not follow the track round a curve behind it, so use it only on a straight.
