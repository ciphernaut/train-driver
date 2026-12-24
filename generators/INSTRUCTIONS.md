# Generator instructions

You are given a crude input (a short description, optionally a photo or sketch) and
must return one **asset pack** the game can load without any engine change.

## What to deliver

```
generators/<id>.mjs        the script that builds the pack (deterministic, no network)
packs/<id>/manifest.json
packs/<id>/model.glb       self-contained glTF 2.0 binary, textures embedded
```

`node generators/<id>.mjs` must recreate `packs/<id>/` exactly. Build geometry in code
(three.js is installed; write the GLB with whatever works under Node 22 and say what you used).
Do not download models, textures or anything else. Original work only: no names, liveries,
logos or look taken from any existing game.

## Conventions (all packs)

- Metres. Right-handed. +Y up. **+Z is forward along the track.** X is across the track.
- Scale is baked in; the root transform is identity.
- Standard gauge: rails are 1.435 m apart, centred on X = 0. Rail-top is Y = 0.
- The engine draws the rails, sleepers and ballast. Never model track.
- PBR materials (`MeshStandardMaterial`-compatible). No external files, no scripts.
- Budgets: train vehicle 15k-80k triangles, a whole stop (station or depot) up to 60k, at most 8 materials,
  model.glb under 10 MB. Must stay usable on an Android tablet.

## kind: "train" (one vehicle per pack)

- Origin at the vehicle's mid-length, on the track centreline, at rail-top.
- Nothing below Y = 0 except wheel flanges (at most 0.03 m).
- Loading gauge: at most 3.1 m wide, 4.6 m high.
- Wheels must sit on the rails (tread centres at X = +-0.7175 +- 0.05).
- Something that should turn with the wheels but is not a rail wheel (a flywheel, a gear) is
  built into the mesh of a wheelset node, on that axle. There is no separate spinning-node type.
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
    "service": "passenger | freight",
    "gaugeM": 1.435, "lengthM": 0, "widthM": 0, "heightM": 0, "railheadYM": 0,
    "bogieCentresZM": [-0.0, 0.0],
    "restsOnZM": [0.0, -0.0],
    "wheelsets": [ { "node": "wheelset_1", "zM": 0, "radiusM": 0 } ],
    "animation": "rigid | wheels",
    "scaleSource": "authored"
  },
  "provenance": { "sourceType": "generated", "generator": "generators/<id>.mjs", "input": "<the crude input>" }
}
```

`lengthM` is over buffers/couplers and must match the geometry within 1 cm.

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

- A truck's `restsOnZM` is `[front, rear]` in pack space as built: a bogie's outer axles; the
  same Z twice for a single axle (it then follows the track's direction at that point); a
  tender's bogie centres. A tender's own bogies are separate trucks, listed like any other.
- The engine moves every node of a truck by the same turn about a vertical axis plus a sideways
  shift, so that the truck's two points sit on the track. It never tilts or lifts anything.
- Every node named in a truck must be a direct child of the scene root with no rotation and unit
  scale (the same rule as wheelsets and rods, with the same exception for the built angle of a
  connecting or rocking rod). A node belongs to at most one truck. Nodes in no
  truck are the main body. Wheelsets and rods that belong to a truck are listed in it and still
  spin and move as described above. A wheelset goes in the truck whose own axles it is: the
  wheels under a tender belong to the tender's bogies, not to the tender body that spans them.
- Put the frames, springs and axleboxes of a bogie in the bogie's node, not in the main body.
- Leave room to swing. On a 30 m curve a bogie turns up to 15 degrees and slides up to 0.4 m
  sideways under the body, and a tender turns up to 25 degrees against the engine: keep 0.15 m
  clear around a truck, and nothing rigid bridging the gap between engine and tender (a drawbar
  or fall plate belongs to one of them and may overlap the other loosely).
- These fields need `"schemaVersion": "1.1.0"`; a pack with none of them may stay on 1.0.0.

### Exhaust

```json
"exhausts": [ { "type": "steam", "positionM": [0, 4.4, 8.9] } ]
```

`positionM` is where the smoke leaves, in pack space: the centre of the chimney top (or of a
diesel's exhaust stack, with `"type": "diesel"`). The engine draws the smoke; never model it.
A steam locomotive puffs four times per turn of the first wheelset named in `rods`.

## kind: "stop" (a station or depot the train halts at)

- Origin on the track centreline at rail-top, at the middle of the stopping place.
- The track corridor must stay clear: nothing inside |X| < 1.75 below Y = 5.0
  (platform edges start at |X| >= 1.75; platform surface about Y = 0.76).
- Everything stands on ground at Y = -0.35 (the engine's ground level beside the track).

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

## Before you hand back

Re-read your GLB from disk and check, in a script, that: it parses; the bounding box matches the
manifest; nothing breaks the clearance rules above; triangle and material counts are in budget.
Report the numbers. Do not start a browser or a server; the visual check is done separately.
