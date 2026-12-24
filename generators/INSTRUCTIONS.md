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
- If you can, make each wheelset a separate named node `wheelset_<n>` whose local origin is on
  its axle centre, so the engine can spin it; list them in the manifest. Otherwise use "rigid".

```json
{
  "schemaVersion": "1.0.0", "id": "<id>", "kind": "train",
  "displayName": "...", "style": "authored", "units": "m",
  "coordinates": { "up": "+Y", "forward": "+Z", "handedness": "right" },
  "files": { "model": "model.glb" },
  "train": {
    "role": "locomotive | coach | wagon",
    "service": "passenger | freight",
    "gaugeM": 1.435, "lengthM": 0, "widthM": 0, "heightM": 0, "railheadYM": 0,
    "bogieCentresZM": [-0.0, 0.0],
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
  exception is a connecting rod, which carries its built angle in `rotation.x` (nothing else).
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
- `crosshead` (optional): a node (crosshead plus piston rod) translated along Z with the small end.
- Valve gear may be modelled static.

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
