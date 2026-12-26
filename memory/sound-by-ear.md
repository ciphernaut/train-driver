---
name: sound-by-ear
description: what the user has heard and chosen in the engine sound; ask their ear before changing exhaust, rumble or beat shape
metadata:
  type: feedback
---

The user listens from the cab on the Ashby Belle and judges the sound by ear. On 2026-12-25:
the measured voice is great at low speed; at about 75 km/h it turned to noise, with measured
voices on or off. In a listening test they chose the wheel rumble at half its level and a
"gallop" (the beats of a wheel turn unequal in strength and spacing at speed): "both great".
Shorter, sharper, brighter beats at speed ("notched up") they disliked: "clappy and less
pleasant". They want more rail-joint clank "at some stage". A six-note chime whistle worked
out from a real whistle's chamber lengths (equal strengths, plain opening) on the Copper
Kestrel: "sounds much better" than the single-note whistle it borrowed.

Later that day: birdsong everywhere and a "constant background hissing" were "a bit much at
times"; they asked for birds only near woods and ducks near ponds. Which hiss they meant (wind
or the engines' steam) was a guess, so both got a level slider on the settings panel.

**Why:** no agent can hear. Measurements showed two possible causes and could not tell which
mattered; a throwaway build with tick boxes to switch each change while running settled it in
one go.

**How to apply:** for any change to how the trains sound, give the user switchable variants to
hear (a temporary `?try=` panel worked well, or, for a level, a slider on the settings panel) before building one properly, and say plainly that
it was measured, not heard. Do not make beats shorter or brighter to "clarify" them. The
figures they chose are `gallop` and `wheelRumble` in `src/voices.js`. See [[measured-voices]].

**Small speakers (2026-12-26).** The user listens on a laptop. Radium Queen's three pile hums
(55, 43 and 68 Hz, nothing over 400 Hz: 72 to 91% of the energy under 100 Hz) could not be
perceived there at all; a trial an octave up (110 and 113 Hz) could, and the user wanted it as
the default ("it will come down to the acoustics of the player's setup"). It is: the Queen's hums are
`mid` (default), `pulse` and `hum`. A continuous voice
must have energy where small speakers can sound it: check the bands of a render (most of the
energy above about 200 Hz) before offering it to be heard.
