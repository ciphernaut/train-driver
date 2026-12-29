# Useful URLs
Moved from AGENTS.md on 2026-12-26. Read this before working on useful URLs and running options.

Useful URLs: `/?world=1` (a bigger world grown from the seed, any text; `&long=700` for longer still; `&kits=off` for no dry country; four trains by default, `&trains=6` at most), `/?service=freight` (goods train, calls at depots), `/?cam=wheels`,
`/?loco=<pack>&consist=<pack>,<pack>` (locomotives: `train-loco-pacific`, `train-loco-garratt`,
`train-loco-steampunk`, `train-loco-saddle`, `train-loco-turbine`, `train-loco-atomic`, and the imported `train-loco-soviet` and `train-loco-works-tank`),
`/?loco=train-loco-prop&drive=1` (the propeller trolley flat out under the player's hand;
`/?world=1&loco=train-loco-prop` in a grown world; `?try=prop:rasp` for another drone variant),
`/?loco=train-loco-saddle&consist=train-wagon-slag,train-wagon-schnabel&service=freight` (works train),
`/?loco=train-loco-turbine&drive=1` (the steam turbine express under the player's hand; `?try=turbine:rush` for another drone variant),
`/?loco=train-loco-atomic&drive=1` (Radium Queen under the player's hand),
`/?loco=train-loco-atomic&try=atomic:pulse` (tries another pile hum variant for the visit: `pulse` or `hum`; the default is `mid`),
`/?loco=train-loco-atomic&voices=off&card=1` (the card with the synthesised pile hum and `Plain muffled beats (?voices=off)`, no measured credit),
`/?card=1` (the followed engine's card, G) and `/?card=back` (the same turned over: its name and sliders),
`/?cards=1` (the collection, the Cards button) and `/?cards=<pack>` (that engine's card large in it; only the collection if the player has no such card),
`/?found=none` (nothing has been found yet, whatever the browser keeps: an engine a layout hides stands where it was left; `?found=train-loco-gyro` has it on shed; nothing found on such a visit is kept),
`/?seen=<pack>,...` and `/?improve=<pack>:can|done,...` (or `=none`: engines seen but not yet to be driven, and engines
that can be improved or have been; `:can` gives the card the round seal "Can be improved", `:done` gives it the line saying what was earned; with
`&cards=<pack>` to see it. Any one of `?found=`, `?seen=` and `?improve=` speaks for
all three: one not given counts as none, whatever the browser keeps, and nothing marked on such a visit is kept),
`/?points=ashbyIn:straight` (set points by hand), `/?track=brick`, `/?scene=none`,
`/?trains=1..4` (one to four trains; default two), `/?time=20.6` (the hour of the day, clock stopped: dusk; `&day=48` starts it again, minutes to a day), `/?steam=off` (no chimney smoke or leaking
steam from the scenery; V),
`/?at=thornfield,58,78,6,-90,-4` (the market place and its hot-air engine), `/?view=console` (the driver's desk, C),
`/?view=scenery` (nothing on screen but the view, H), `/?s=1680&drive=1` (start under the
player's hand flat out just before the fast line), `/?s=1560&speed=54&drive=0.6&trains=1` (derail
at the next corner and bring the crane out), `/?follow=<n>`, `/?accidents=off`, `/?crane=off`, `/?yard=off`,
`/?lod=off` (far-off vehicles drawn whole, not from their lighter stand-ins),
`/?voices=off` (no measured voice parts from the catalogue, for hearing it against the measured
ones: an engine without a drive keeps the plain voice, while one with a `drive` keeps its
synthesised drone; Radium Queen's card still names the hum and its variant and reads
`Plain muffled beats (?voices=off).` with no measured attribution),
`/?at=shedArr,10,-10,95,0,-89` (over the turntable), `/?at=start,545,-40,16,-20,-14` (Ashby yard),
`/?s=1680&drive=1&points=yardIn:branch&trains=1` (flat out round to Ashby yard and through its reception road),
`/?at=yardRoad,-60,-25,14,-150,-12&service=freight&warp=2500` (the yard, about when the first goods train is exchanging wagons).
`?yard=off` leaves out the engine shed and the shunting yard's engine and wagons (its rails stay).

`/?scene=scene-narrow-test` (the gauge test line, in no list of worlds: standard, four-rail and narrow track, the changer, mixed and narrow points, each kind of rail end; `&at=ch,2.3,6,1.8,90,-10` stands beside the changer; other labels: `std`, `scrap`, `four`, `fork`, `stub`, `bend`, `split`, `deep`, `deepEnd`, `spur`).

`/?scene=scene-mine-test` (the mine test line, in no list of worlds: a yard, a gauge changer and narrow track under a hill marked as a mine; labels: `start`, `steam`, `stdEnd`, `steamRoad`, `ch`, `mine`, `exchange`, `mouth`, `canary`, `railEnd`, `j1`, `j2`, `ore`, `lost`, `worked`).

`/?scene=scene-couple-test` (the coupling test line, in no list of worlds: a yard with no pilot, wagons standing in a siding and one hidden on the main line; `&cam=free&at=siding,-14,-9,5,-35,-12` sees the two in the siding, the hidden one behind; labels: `start`, `yd`, `yardStem`, `y1`, `west`, `in`, `siding`, `mid`, `east`, `stdEnd`, `ch`, `four`, `fork`, `stub`, `deep`).

`&stand=<label>[,<alongM>]` stands the first train with its front that far past the label, at rest, under the player's hand (`&stand=j2,-10`: in the mine, on narrow track). A label the layout has not got, or a place with no rails for the train, leaves it where it was, with a warning in the console. A vehicle that changes gauge, stood on four-rail track, is set standard: `j1,-10` puts Brass Halcyon's front on the last four-rail piece with its wheels set wide, good for a still but not for judging wheels or driving on.

`?lit=1` lights every lamp of a scene's mines from the start (`game.mines.light(true)` in a script does the same, and `light(false)` puts them out); without it only the caverns the scene lights and the ore are alight.

`?beams=each` or `?beams=one` fixes the driving lamps to separate beams (up to three) or a single combined beam for this visit.
`?lampsout=1` darkens the whole initially followed train, including its windows, fire and tail. Try
`?scene=scene-ashby-vale&loco=train-loco-gyro&time=22&view=console` with and without it.

`?signals=semaphore` or `?signals=lights` draws the signals that way whatever the world and the setting. `?news=all` shows the whole list of changes (`src/changelog.js`) first on the loading screen and stamps nothing; with `hold=loading` the screen stays up to be looked at. A returning player (stored settings, `seen` below the newest entry) sees what is newer, once, and the loading screen then waits for Start (not under a script: `navigator.webdriver`).
