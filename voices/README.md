# Voices: the sound of real steam engines, written down

Each file here describes what one real steam engine, or one class of them, sounds like: a
handful of numbers for the beat of its exhaust, its whistle and its hiss. The numbers were
measured from recordings. A synthesiser can make a sound from them; the game in this
repository does (`src/sound.js`).

Why: few of these engines are left, and fewer every decade. Most recordings of them cannot be
freely shared. A measurement can. These files hold facts about a sound, not the sound, so
they are free for anyone to use for anything: see `LICENSE` (CC0 1.0).

No recording is kept here, and none can be rebuilt from these files (see "Staying a
description" below).

## An entry

`<id>.json`, listed in `index.json`:

```json
{
  "schemaVersion": "1.0.0",
  "id": "example-class-1234",
  "classId": "example-class",
  "class": "Example class",
  "engine": "No. 1234",
  "facts": { "arrangement": "0-6-0", "cylinders": 2, "layout": "inside", "driverMm": 1575, "gaugeMm": 1435, "units": 1 },
  "factsSource": "where the facts were looked up, and when",
  "exhaust": {
    "bands": [{ "hz": 500, "q": 1.2, "level": 1 }, { "hz": 2000, "q": 0.8, "level": 0.4 }],
    "attackS": 0.006, "decayS": 0.08, "atBeatsPerS": 5, "unevenness": 0.2,
    "measured": { "recording": "site-123", "fromS": 4, "toS": 12, "notes": "" }
  },
  "whistle": {
    "partials": [{ "hz": 600, "level": 1 }, { "hz": 756, "level": 0.7 }],
    "openS": 0.1, "riseCents": 80, "riseS": 0.3, "breathLevel": 0.2,
    "measured": { "recording": "site-123", "fromS": 0.5, "toS": 2.1 }
  },
  "hiss": { "lowHz": 3000, "highHz": 9000, "measured": { "recording": "site-123", "fromS": 20, "toS": 24 } },
  "recordings": {
    "site-123": { "site": "", "url": "", "title": "", "author": "", "licence": "", "retrieved": "2026-12-25", "file": "preview mp3" }
  },
  "measuredBy": "", "tool": "tools/measure_voice.py 2", "checked": "spectrogram, who, when; not yet heard"
}
```

(The numbers in this example are made up.)

**Who it is.** `id` names the file. `classId` is a short name for the class, shared by every
entry for that class. `engine` is the particular engine recorded, if known.

**Facts** about the engine, looked up, with the source in `factsSource`. They decide which
other engines may borrow this voice. `cylinders` is per engine unit; `units` is 2 for an
articulated engine with two sets of cylinders (a Garratt). `layout` is `inside` or `outside`
(where the cylinders are). `driverMm` is the driving-wheel diameter. Leave `facts` out if the
engine could not be identified: the entry can then only be used by name.

**Parts.** `exhaust`, `whistle` and `hiss` are each optional, but there must be one. A part
is one thing the engine does, measured from one stretch of one recording.

| Field | Meaning |
|---|---|
| `exhaust.bands` | 1 to 4 bands of noise that make up one beat, each the shape of noise through a band-pass filter: centre `hz`, sharpness `q` (centre over the width at −3 dB), `level` relative to the strongest band, which is 1. They are fitted to the spectrum of the beat, so together they rebuild it |
| `exhaust.attackS` | time for a beat to rise from 10% to 90% of its peak, with what is sounding between beats taken off first. Less than half the time between beats… |
| `exhaust.decayS` | …and the time for it to fall 20 dB from its peak… |
| `exhaust.atBeatsPerS` | …both measured when the beats came at this rate. Faster beats are shorter, in rise and in fall |
| `exhaust.unevenness` | how much stronger the strongest beat of a wheel turn is than the others: its mean peak level over the mean of the rest, minus 1. 0 is perfectly even |
| `whistle.partials` | 1 to 8 steady tones: `hz`, and `level` relative to the strongest, which is 1 |
| `whistle.openS` | time for the whistle to rise from 10% to 90% of its level |
| `whistle.riseCents` | how far below its steady pitch the whistle is when a tenth open, in cents (a line fitted through the pitch of one tone as it climbs: of those at least half as strong as the strongest, the one furthest from the others) |
| `whistle.riseS` | how long from then until it reaches its steady pitch. Optional: left out, the pitch arrives as the level does |
| `whistle.breathLevel` | how much of the whistle is rushing steam rather than tone: the level of what is left when the tones are taken out, over the whole (both root mean square) |
| `hiss.lowHz`, `hiss.highHz` | the band the standing hiss fills, at −6 dB |

The rhythm of the exhaust is not here: it follows from the cylinders. Two cylinders give four
beats to a turn of the driving wheels, three give six. (At speed the game makes the beats of a
turn unequal, a gallop. That pattern is the game's own invention, not a measurement: no entry
holds one yet.)

No part has a loudness: how loud a recording is says more about the microphone than the engine.
(The game plays a measured exhaust with the same noise power as its plain one, and a measured
whistle's tones as loud together as its plain whistle's.)

**Where it came from.** Every part has a `measured` block naming a recording (a key in
`recordings`) and the seconds of it that were used (`fromS`, `toS`), so that anyone can measure
the same stretch again. Every recording gives the site, address,
title, author and licence as shown on its page, the date it was fetched, and whether the file
was the original or a preview. `permission` records an owner's leave where that was needed.
`measuredBy`, `tool` and `checked` say who measured it, with what, and who has checked it
and how. An entry nobody has listened to says "not yet heard". All of this is required: an
entry with a part that does not say where it came from, or with facts and no `factsSource`,
is refused.

**Ranges.** Every figure must lie in a range, wide enough for any steam engine and there so
that a slip of the pen cannot reach the synthesiser: frequencies 20 to 20000 Hz; `q` 0.1 to
30; levels 0.001 to 1; `attackS` up to 1 s, `decayS` and `openS` up to 3 s, `riseS` up to 5 s
(none under a thousandth); `atBeatsPerS` 0.05 to 40; `unevenness` 0 to 2; `riseCents` within
2400 either way; `breathLevel` 0 to 1; `cylinders` and `units` whole, 1 to 4; `driverMm` 300
to 3000; `gaugeMm` 300 to 2200. `src/voices.js` holds the list.

**A whistle worked out, not recorded.** Where the size of a real whistle is known, its notes
can be calculated with no recording at all. Such a whistle has `calculated` in place of
`measured`:

```json
"whistle": {
  "partials": [{ "hz": 498, "level": 1 }, { "hz": 398.4, "level": 1 }],
  "calculated": { "document": "chart-1", "rule": "hz = 15936 / (4 x inches)", "chambersIn": [8, 10], "notes": "" }
},
"documents": { "chart-1": { "site": "", "url": "", "title": "", "author": "", "licence": "", "retrieved": "2026-12-25" } }
```

`document` is a key in `documents` (where the dimensions were published), `rule` says how a
length became a note, and `chambersIn` gives the lengths in inches, one for each of the
`partials` in the same order, so that anyone can work the notes out again. Only the notes are
known: `openS`, `riseCents`, `riseS` and `breathLevel` may be left out, and the game then uses
its plain whistle's. Say in the notes what is a guess (the levels usually are). A part is
either measured or calculated, never both; only a whistle can be calculated so far. An entry
that is a whistle and not an engine has no `facts`, so no engine borrows it by likeness: an
engine takes it by name (`voice: '<id>'` in `src/roster.js`) and plays it unshifted.

Dimensions are facts, like measurements: take the numbers, name the document, and record its
licence as stated ("none stated" if so). Do not copy a document's text or layout.

## Staying a description

An entry may hold at most **60 numbers** in all, and no list longer than **12**. That
is enough to describe a sound and far too little to rebuild a recording. No spectrograms, no
envelopes sampled over time, no trained models. `node tools/check-voices.mjs` enforces it,
and the game refuses an entry that breaks it.

## Which recordings may be measured

- Any Creative Commons licence, including non-commercial and no-derivatives, and anything in
  the public domain. Measuring takes facts and makes no copy.
- Not recordings whose terms forbid this kind of use: personal-use-only licences (the BBC
  Sound Effects licence is one), or sites that forbid analysis.
- All-rights-reserved recordings only with the owner's permission, recorded in the entry.

## Voices that are not measured

Engines in the game that are not piston steam engines — a propeller trolley, a steam turbine,
say — have a continuous voice (`drone`) from `DRONES` in `src/voices.js`, in variants the
player chooses between by ear in the settings panel. Every figure of a drone is invented and
measured from nothing: no engine of the kind has been recorded here. How loud each one stands is
set against the plain exhaust beat of a steam engine (`plainRms`, in the same file). The
trolley and turbine have no facts, match nothing in the catalogue, and their voices are
synthesised outright.

The atomic drive's drone is the **pile hum** (`label: 'pile hum'`, `beats: true`, default
`pulse`; variants `pulse`, `low` and `bell`, with steady Hz pairs in the variant definitions:
55/58, 43/47 and 68/73 Hz). It has two tone layers, each with harmonics 1, 0.5, 0.3 and 0.2,
and one bandpass noise layer at 1,200 Hz with Q 0.65 for the safety valves; there is no rod
knock, and the pitch does not follow the pile, so the throb stays steady. Its tones sound at
`level × share × (0.2 + 0.8 × pile)`: a 20% floor when cold, full at pile 1, 60% at half. The
valve noise sounds at its full share only while the safety valves are open (`safetyOpen`), is
silent shut, and does not rise or fall with the pile. A missing machine silences the whole
drone; a non-finite state reads as 0 and states clamp to 0..1.

An atomic engine's voice therefore stands on **two independent sources**: the invented
synthesised pile hum, and the catalogue's parts for a piston engine if its roster facts match
them — its exhaust and whistle are borrowed from the nearest measured entry just like any other
engine's (for the test engine of 1,800 mm driving wheels and two cylinders, GWR 2251 No. 3205's
single measured band fits at 192 × 1575 / 1800 = 168 Hz). When the catalogue is empty or voices
are switched off, the hum still plays and the exhaust falls back to the plain beats. In either
case a beat-bearing drive's exhaust is muffled by an invented, unmeasured condenser treatment in
`exhaustBursts`, applied *after* the ordinary recipe (measured or plain, and after its
normalisation): frequency × 0.8 and gain × 0.35, with attack, decay and Q unchanged. Thus the
borrowed 168 Hz band plays at 134.4 Hz. The chosen variant is the setting `voiceAtomic`
(default `pulse`; `?try=atomic:<variant>` tries one for a visit only).

On the engine card, a beat-bearing drone is named apart from its synthesised hum: matched it
reads, for example, `Voice: pile hum, synthesised ("pulse"). Muffled beats from GWR 2251 class
No. 3205.`; with no catalogue entry it reads `... Plain muffled beats.`; with `?voices=off` it
reads `... Plain muffled beats (?voices=off).` and names no measured engine. The attribution
comes from the exhaust match, and any other measured part borrowed from a different entry is
named as its own (for example `Whistle from ...`). Non-beating drones keep their earlier
`; measured from no machine` line. `tools/check-voices.mjs` prints a beat-bearing drone's
synthesised label without that blanket disclaimer and keeps the separate part rows.
`tools/voice-render.sh` with `BLOW=1` feeds `safetyOpen` to the driven stand-in for a render
(opening the valve roar); `NAME=lift` keeps that render beside the closed control.

## Adding an entry

1. Put the recording in `scratch/research/sounds/<site>-<id>/` (never committed) with a
   `source.json` giving `site`, `id`, `url`, `title`, `author`, `licence`, `retrieved`, `file`.
2. Look up the engine's facts. Do not guess them.
3. Measure each part: `uv run tools/measure_voice.py <audio> --part exhaust --from 4 --to 12
   --source <source.json> --out draft.json --spectrogram exhaust.png`
4. Check the draft against the spectrogram. Field recordings have wind, voices and other
   trains in them. Correct what is wrong and say so in `measured.notes`.
5. Save the entry as `voices/<id>.json`, add its id to `index.json`, and run
   `node tools/check-voices.mjs`, which also prints which engines now take which voice.
