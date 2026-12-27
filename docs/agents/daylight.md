# Daylight
Moved from AGENTS.md on 2026-12-26. Read this before working on daylight, the sky and night lighting.

The world has a clock (`src/daylight.js`, pure, `tests/daylight.test.mjs`): sun up 05:30 to
20:30, a day in 48 minutes by default with the dark hours three times as fast (settings panel:
the hour the world opens at, and how long a day lasts, 0 for a stopped clock). Everything is a
function of the sun's height: one table of colours and strengths (`KEYS`), invented and chosen
from stills. `src/sky.js` draws it: a dome round the camera shows the day photograph fading
into a painted dusk and a starry night (`scene.background` is no longer used once the photo
has loaded), the one shadow lamp is the sun or, at night, the moon, and exposure rises by half
in the dark. As it gets dark, materials that glow are turned up by name (`TURN_UP`: the pack
writer's `Lamp glass` and `Molten`), plain `Glass` is lit from inside (every window of every
generated building and coach alike), each mesh of `Molten` gets a soft glow that rides with it,
and three point lamps stand at the fires that count for most from the camera. A material with
no name is left alone (signal and point lamps set their own, and a train pack's `glows` clone
their materials and clear the clones' names so Sky leaves their face emission to the machine).
The train the player is with throws a beam down the line at dark (`Sky.beam`, one spot light
always in the scene; `trainLamps(trains, mine)`): a short yellow one (`BEAM_OIL`, 70 m) from the
middle of its front, or what its pack's `headlamp` says (`BEAM_ARC` for a carbon arc, with a
flicker). No other train has a beam, and it casts no shadows.
Each train shows a white lamp at its head and a red one at its tail (`trainLamps`: glows that
light nothing). A pack glow with an optional `halo` radius gets one private soft additive sprite
on each of its meshes, centred on the mesh's local bounding-sphere centre and twice the radius
across, at opacity `level × dark`; `trainLamps` visits them before its daylight early return so
noon still hides them, they ride inside the full model (out of Sky's `glowing` and `fires` lists,
the three fire lamps and the far stand-in) and fade by day while the face stays lit. Weather and
seasons are wanted later.

A material made in the engine's own code may say how brightly it is lit at dark, `userData.lit`:
`Sky.collect` finds it by that and turns its emission up from nothing to that strength as windows
are, once it is half dark. Thornfield's engine shed (`src/shed-look.js`, `look: 'works'`) is lit so:
its panes (windows, rooflights and lantern, one material) and its pools of light, which are soft
round patches added to the floor, the yard and the walls under each lamp (black by day, so nothing).
Its lamps are `Lamp glass`. Three heaps of live coals (a stove in each half of the shed, the ash
pit) are `Molten`, each a mesh of its own, so the fire lamps go to them when the camera is near:
they are what lights the engines, and the shed has no lights of its own.
