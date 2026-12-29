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

**Driving lamps.** At dark, `Sky.trainLamps(trains, mine, camera, shed)` draws the plan from
`src/lamps.js`. The first vehicle with driving lamps supplies them all. If it is pushing,
they burn at half strength and a copy of the first lamp burns at half strength on the
leading vehicle, 1.3 m up. A train with no driving lamps has only the red tail on its
last vehicle, 1.25 m up. Derailment puts out both ends until cleared.

`lampState` decides which lights burn. A waiting engine (`waits` and no `hasDriven`)
and every train with `lampsOut` are dark. The first movement or opening the regulator
by hand ends the wait for lighting, even if the engine returns to park. Discovery and
selection alone do nothing. Sky gives a dark consist private unlit copies of its
clock-lit materials, including the stand-in's, hides fires and halos and masks machine
emission without changing machine state. The shared originals follow the clock and
return when the train lights or a vehicle leaves it. A derailed train or an unfollowed
engine in `yard.engines` keeps its windows and fire, with lamp glass, driving lights
and tail off. Following a shed engine or leaving for the line lights it normally.

Each glass carries a depth-tested sprite three times its width, at vehicle-local (z, y, −x)
for pack [x, y, z]. It fades as the camera comes round behind it (`glowFade`), unlike the
0.54 m tail sprite. A lamp naming a truck rides a separate mount given the same turn and
shift by `Train._swing` before Sky places its glow, beam and aim. A merged beam takes the
stronger lamp's mount on that vehicle. The temporary wagon lamp stays on the wagon.
Beyond 300 m the stand-in has trucks at rest and the lamps sit at their rest positions. Sky keeps the
sprites until the train leaves the list, changes consist or the beam setting changes.

Sky keeps five shadowless spots in the scene. The followed train takes up to three.
All remaining spots go to the nearest other lit trains within 400 m of the camera, one beam a train as *one beam* would make it;
a train keeps its spot until it leaves that range or another has been nearer for a second
(`spareBeams`). With the setting at *one beam* two spots stay visible, one reserved for the followed train
and one for the nearest other train. The shunting pilot joins the line trains for lighting.
Seen from more than 40 m a glow is drawn larger, easing up to a floor of 0.9 degrees of view
by 60 m, capped at 14 m (`glareSize` in `src/lamps.js`), and by 150 m as much brighter as its kind is stronger
than an oil lamp; the red tail has the same floor at a third of the strength. Within 40 m a glow
is its size on the glass.
Daylight turns their intensities to zero. Below 0.08 darkness the driving lamps and tail are
off, above it their strength rises with darkness × 1.6 up to full. Oil wavers slowly and the
carbon arc flickers. Each beam aims at rail height 45% of its reach ahead of its own glass.
The Daylight panel's Driving lamps choice (`Sky.setBeams`) defaults to `each`: one beam
per lamp, merging nearest pairs on the same vehicle down to three. With `one` three spots are
hidden and one shines from the middle of the foremost lit vehicle's lamps, at combined
power capped at 170. Only a mode change alters the count seen by the shaders.

A pack glow with an optional `halo` radius gets one private soft additive sprite
on each of its meshes, centred on the mesh's local bounding-sphere centre and twice the radius
across, at opacity `level × dark`; `trainLamps` visits them even by day so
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

**Underground.** In a mine it is black at every hour, and the light goes by where the camera is.
`underground(look, depth, lit)` (`src/daylight.js`, pure) takes what `daylight` gives and how deep the
camera is (`depthAt` in `src/mine.js`: 0 at the mouth, 1 from 25 m on). In the open it gives back the
very same object, so nothing changes there; on the way in the sun, the sky's light and its
reflections go to nothing, the haze to black and close by (`UNDER`: from 6 to 70 m, against `HAZE`'s
300 to 1,700), and `dark` to 1, which turns up the lamps, the driving beams and the exposure as
nightfall does. A mine whose lamps burn (`lit`, false until something lights it) keeps a low warm
light and is seen further. Only a hill marked `mine` is dark: a plain tunnel is lit as before.
The reflections go out by the scene's own strength (`environmentIntensity`), for rock, timbers and trains alike;
a material's `envMapIntensity` says nothing to the scene's picture of the sky.

All that is seen is lit by the one look, so a camera outside sees a mine's inside lit as the day is.
Two things at each mouth put that right (`src/mine-look.js`, faded each frame by `userData.update`).
Five thin black *curtains* 3 m apart, seen from outside only, make the way in go dark: from 4 m in,
or from 2 m past a lit cavern that begins within 25 m, so that its glow is seen from outside. They
fade with the camera's depth, and each over the last 3 m before the camera passes it. One *card*,
just outside and facing in, is the colour of the hour's horizon and shows as the camera goes deeper:
from inside, the mouth is a patch of sky and not a black hole. Seen in stills of the test line only.

**Lamps in a mine** (`src/mine-look.js`). A cavern with `lamp` is lit at every hour, one with `glow` has
veins of ore in its walls in that colour, and all the other lamps are dead until the mine is lit
(`userData.light(on)`; `game.mines.light(true)`, `?lit=1`; K keeps it). The ore is a band cut from the
cave's own triangles along a smooth noise, seen through any haze. However many lamps burn, a scene with a
mine has four real lights (`MINE_LAMPS`, `lamp-0` to `lamp-3`; one with none has none): each frame they go
to the nearest lamps that burn within 120 m of the camera, 60 strong and warm, or in the ore's colour 20 while the mine is dark and 180 while it is lit (`GLOW`, `GLOW_LIT`),
the first strength tried at which the rock of that wide cavern's walls was plainly read in a still; the veins do not change;
and those to spare are put out by their strength, never hidden, or every shader would be made again. A
lamp that always burns has a halo 9 m across, the same by day and by night, so that the mouth glows from
the line outside. The lamp is too high to be seen through the mouth from far off, so for a camera
outside the mine the halo sinks: at the lamp within 35 m of it, 5.5 m over the datum from 55 m on. From inside it is always at the lamp. No material here has
a name, so `Sky` leaves them alone. The low light of a lit mine (`UNDER.hemi`, 1.2) was looked at in stills
with the lamps on: the lamps' pools stand out from it, and roof facets turned from a lamp are nearly black still.

Over each point lever in a mine hangs a small bulb (`lever-bulbs`, 2.4 m over the datum, at `leverSpots` of
`src/levers.js`), always alight, lit mine or dark. One weak real light more (`lever-lamp`, strength 8 to 7 m),
none of the four above, stands at the bulb nearest the camera. A scene whose mines have no points has neither.
