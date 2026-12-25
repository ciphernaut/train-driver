# Steam voices: a measured catalogue of real engines' sounds

Status: draft for the user's approval, 2026-12-24. Reviewed by a builder check; the user
agreed the answers to its questions on 2026-12-25 (marked below).

## Intent

Preserve what is left of the steam era's sound and make it usable by anyone. Recordings of
real engines, under any licence we were allowed to download them, are **measured**: a small
set of readable numbers (tone bands, decay times, whistle partials) is written down, and the
recording itself is never kept in the repository. The numbers are facts about the sound, not
a copy of it, so the catalogue can be released CC0. The game's synthesiser (`src/sound.js`)
plays each of our invented engines with the voice of its real class (`kin` in `src/roster.js`),
or of the nearest class that has been measured.

Today every engine has the same synthesised voice, tuned by guesswork; no agent can hear it.
This also gives us something to measure our own output against.

## Goals

- A catalogue, `voices/`, of one file per real class or real engine, CC0, with a README that
  explains the format well enough for someone outside this project to use it.
- **Provenance on every item.** Each part of an entry (exhaust, whistle, hiss) names the
  recording it was measured from (site, URL, title, author, licence as shown, date retrieved,
  preview or original, which seconds of it), who measured it, with which tool version, and
  whether a person checked it. Parts of one entry may come from different recordings.
- A measuring tool that drafts an entry from a recording, for a person or agent to check.
- A comparison: the game's own voice for an engine is rendered offline, measured with the same
  tool, and the two sets of numbers are compared. This is the "does it sound right" check.
  For now it reports the differences only; no pass/fail tolerance until real numbers have been
  seen (builder's call, see below).
- Matching by facts: each engine takes the nearest catalogued voice, worked out from facts
  about the classes, so a newly measured class takes over wherever it fits better without
  anyone editing the matches. A tool prints the current match table.
- The engine card shows whose voice the engine has and why (exact class, or nearest).

## Non-goals

- No recordings played in the game, and none committed. (Recordings may still be added under
  the existing CC0/CC-BY rule; that is separate work.)
- No physical modelling from engineering drawings (that was route 3; later, maybe).
- No publishing. Releasing the catalogue is the user's decision.
- Not a Freesound client as a dependency: the user could not get an account (2026-12-24).

## Anti-goals (would make this a failure even if it works)

- **An entry that could rebuild the recording.** Entries hold a handful of readable numbers
  per part. `tools/check-voices.mjs` fails an entry with more than 60 numbers in total, or any
  array longer than 12. No spectrograms, no envelopes sampled over time, no learned weights.
- An entry with numbers and no provenance, or provenance that does not say which part of
  which recording.
- Invented figures presented as measured. Class facts are looked up and the source noted, as
  `src/roster.js` already does; estimates say so.
- Breaking the current sound for engines with no voice.

## Constraints

- Python through `uv` only (PEP 723 inline script metadata, `uv run tools/...py`), no system
  temp directory. Recordings live under `scratch/research/sounds/<source>-<id>/` (untrusted
  downloads: own directory each, run Python with `-I`, pass paths as arguments).
- Engine stays plain ES modules, no build step. `voices/` is served like `packs/`.
- `tools/` stays 403 to other machines; `voices/` is public (it is meant to be).
- No secrets needed. If a Freesound key is added later it goes in `.env` as
  `FREESOUND_API_KEY`, is sent only to `freesound.org`, and the secrets rule in `AGENTS.md`
  is extended to say so.

## Approaches considered

1. **Tool drafts, a person checks, and our output is compared with the reference.** Chosen
   by the user. Catches bad measurements (wind, voices, other trains in field recordings) and
   gives an objective match figure.
2. Tool drafts, a person checks, no comparison. Cheaper, but we would never know whether the
   synth matches the measurements.
3. Fully automatic recording-to-entry. Rejected: bad entries go unnoticed, and an automatic
   fitter drifts towards re-encoding the recording.

Also decided: a catalogue of real classes (not figures inside each train pack), so the work is
useful outside the game; when a class has no entry, the nearest catalogued one is used.

## Design

### Where the sound comes from

**Rhythm belongs to the engine, tone belongs to the voice.** How many beats a turn of the
wheels gives, and how they fall, follows from the engine's own cylinders: two cylinders give
four even beats, three give six, a Garratt's two engine units each give four and drift in and
out of step. Those come from the engine's facts, never from a borrowed voice. What a beat
sounds like (its tone bands, sharpness, decay), the whistle and the hiss come from the voice.

### Facts about classes

The roster gains structured facts for each engine's `kin`, alongside the prose:

```js
facts: { arrangement: '4-6-2', cylinders: 2, layout: 'outside', driverMm: 2000, gaugeMm: 1435, units: 1 }
```

Each catalogue entry carries the same block for the class or engine it was measured from.
Sources for facts are noted in a comment or `factsSource`, as the roster does today.

### A catalogue entry (`voices/<id>.json`)

The shape, roughly (field names are the builder's to settle):

```json
{
  "id": "gwr-2251-3205",
  "class": "GWR 2251 class",
  "engine": "No. 3205",
  "facts": { "arrangement": "0-6-0", "cylinders": 2, "layout": "inside", "driverMm": 0, "gaugeMm": 1435, "units": 1 },
  "factsSource": "where the facts were looked up, and when",
  "exhaust": {
    "bands": [{ "hz": 0, "q": 0, "level": 0 }],
    "attackS": 0, "decayAtSlowS": 0, "decayAtSpeedS": 0, "unevenness": 0,
    "measured": { "recording": "<recording key>", "fromS": 0, "toS": 0, "notes": "" }
  },
  "whistle": {
    "partials": [{ "hz": 0, "level": 0 }], "openS": 0, "riseCents": 0, "breathLevel": 0,
    "measured": { "recording": "...", "fromS": 0, "toS": 0 }
  },
  "hiss": { "lowHz": 0, "highHz": 0, "level": 0, "measured": { "recording": "..." } },
  "recordings": {
    "<recording key>": {
      "site": "Freesound", "url": "", "title": "", "author": "", "licence": "as shown on the page",
      "retrieved": "2026-12-24", "file": "preview mp3 | original"
    }
  },
  "measuredBy": "agent or person", "tool": "tools/measure-voice.py <version>",
  "checked": "who listened to or looked at it, and when; or 'not yet'"
}
```

Any part may be missing (a whistle-only recording gives a whistle-only entry). `voices/index.json`
lists the entries, because the browser cannot list a directory; `check-voices` fails if it and
the folder disagree. `voices/LICENSE` is CC0 1.0; `voices/README.md` documents the format,
the 60-number rule and how to add an entry.

### Matching

For each engine: an entry for exactly its `kin` wins. Otherwise, per part (exhaust, whistle,
hiss independently, since a recording may hold only one), the nearest entry by: same number of
cylinders first, then the nearest driving-wheel diameter (ratio), then same cylinder layout,
then same gauge. A roster engine may pin a voice (`voice: '<id>'`) to override. With no
entries at all, today's voice. `node tools/check-voices.mjs` prints the table (engine, part,
voice, exact or nearest, and why) and runs the format checks.

**A borrowed voice is fitted to the engine** (user agreed, 2026-12-25). When the voice is not
the engine's own class:
- Exhaust tone bands are scaled by the ratio of driving-wheel diameters (source over engine),
  so a bigger engine sounds deeper.
- The whistle is played as measured, shifted slightly per engine (as today's name hash does)
  so two engines sharing a voice can be told apart.
- A cut-off: if the nearest entry's drivers differ from the engine's by more than about 40%,
  that part keeps today's generic voice.
- The engine card says which happened ("own class", "nearest, scaled", "generic").

### Measuring (`tools/measure-voice.py`)

`uv run tools/measure-voice.py <audio> [--from S --to S] [--part exhaust|whistle|hiss]`
prints a readable report and writes a draft entry part to stdout or a file. It measures:
beat times and rate; two or three exhaust tone bands (peaks of the spectrum averaged over
the beats); attack and decay per beat; beat-to-beat unevenness; whistle partials (frequency
and level of the strongest peaks), opening time and pitch rise; the hiss band. Recordings sit
under `scratch/research/sounds/<source>-<id>/` with a `source.json` holding the provenance,
written by hand or by a fetch helper; the tool copies it into the draft.

A person or agent then checks the draft against a spectrogram the tool saves beside the
recording (in `scratch/`), corrects it, and commits the entry. An agent's spectrogram check is
enough for an entry to be used in the game; `checked` then says "spectrogram, <who>, <date>;
not yet heard". Listening stays the user's, as `AGENTS.md` already says.

### Comparing (`tools/voice-test.html` + the same Python tool)

A dev page loads `src/sound.js` with an `OfflineAudioContext`, drives a stand-in train (an
engine id, speed, throttle, a whistle at a set time) frame by frame with `suspend()`, renders
a few seconds and saves a WAV to `scratch/` (as other dev pages save there through
`serve.mjs`). It is run through headless Chrome like `tools/shot.sh`. `measure-voice.py
--compare <entry> <our.wav>` measures ours and prints both sets of numbers side by side with
the differences. `src/sound.js` must therefore accept an injected audio context, and the
render must be able to sound one part alone (exhaust only, whistle only, hiss only) so rumble,
rail joints and Doppler stay out of the measurement. The synth itself has to be rebuilt as far
as needed to play what an entry says: several exhaust bands, a measured whistle chord with its
opening, a hiss band.

### In the game

`src/sound.js` loads `voices/index.json` and the entries at start, and builds each train's
voice from its matched parts: exhaust bands and decay, whistle partials and opening, hiss
band. Beat count and pattern from the engine's own facts. Anything missing falls back to
today's numbers. The engine card adds a line: "Voice: GWR 2251 No. 3205 (nearest: two
cylinders, drivers 1575 mm against 1219 mm)", or "Voice: generic, nothing measured yet".

### Getting recordings

**Which recordings may be measured** (user agreed, 2026-12-25):
- Yes: any Creative Commons licence, including NC and ND, and public domain. Measuring takes
  facts and makes no copy.
- No: anything whose terms forbid this use, beyond copyright, e.g. personal-use-only licences
  such as the BBC Sound Effects (RemArc) licence, or sites that forbid analysis.
- Only with the owner's permission (recorded in the provenance): all-rights-reserved recordings.

The `AGENTS.md` hard rule becomes: recordings *played in the game* must be CC0 or CC-BY and
credited; recordings *measured* follow the list above; the catalogue itself is CC0.

Freesound preview MP3s of CC0 and CC-BY sounds may be fetched without an account (they play
publicly on the site, and those licences allow copying). Fetch gently: the site rate-limits
(HTTP 429 seen after two quick searches on 2026-12-24).

No account is needed for the first entries. Wikimedia Commons downloads are open and each file
page gives its licence. Freesound recordings can be downloaded by hand when the user has an
account; a small Freesound API helper can follow if a key is added. Candidates already seen
(2026-12-24): Freesound CC-BY "Steam Train 3205 1" by Keith Selmes (South Devon Railway;
class to be looked up, believed GWR 2251), "K183" by doubletrigger (Victorian Railways K
class), CC0 whistles by Bidone and Heigh-hoo, and a CC0 departure from Moor Street by
keithpeter (engine not named). An unidentified engine can still give an entry, with its
facts left out; it then matches nothing by facts, but can be pinned.

## Calls made by the designer (the user may overrule)

- The comparison reports only, for now.
- Freesound previews of CC0/CC-BY sounds may be used without an account.
- An agent's spectrogram check is enough to use an entry in the game.

## Left to the builder

- Exact field names and units in the entry format, within the shape above and the 60-number rule.
- Which Python libraries (numpy, scipy, soundfile or librosa) and how the measurements are
  computed, as long as the report says how each number was got.
- The weights in the matching, within the order of priority above.
- How the Garratt's two units drift (independent phases from its two sets of driving wheels
  is the obvious way).
- Which recordings make the first entries; at least one full entry (exhaust and whistle) and
  one comparison run, before calling it done.
- Docs: `AGENTS.md` (layout table, checking-your-work, known gaps) and the sound hard rule
  updated in the same change; a memory entry recording the "measure any recording we were
  allowed to download, keep only numbers" decision.

## What building it changed (2026-12-25)

`voices/README.md` is now the authority on the format. Differences from the sketch above:

- `exhaust` has `decayS` (time to fall 20 dB) with `atBeatsPerS` (the rate it was measured at),
  not a slow and a fast decay: one recording gives one speed.
- `hiss` has no `level`, and no part has a loudness. The game makes a measured exhaust and
  whistle as loud as its plain ones.
- `whistle` gained an optional `riseS`: the first real whistle measured opens in 0.04 s but
  climbs in pitch for nearly half a second.
- Exhaust bands are fitted to the spectrum (the synthesiser's own band shape, least squares),
  not picked as peaks, so a band that is only a shoulder on another is found.
- The tool is `tools/measure_voice.py` (underscore, so its tests can import it).
- The crane has no facts and keeps the plain voice.

### After the review (2026-12-25)

- `attackS` is read from as far back as half the gap between beats, with what sounds between
  beats taken off, and the synthesiser shortens it with the beat rate as it does the decay. The
  first tool read only 30 ms back, so 3205's attack was the edge of that window (0.025 s); it
  is 0.099 s.
- The validator requires what the design said every entry carries: the seconds used, who
  measured and checked it, and where the facts come from. It counts the 60 numbers over the
  whole entry, and every figure must lie in a range (listed in `voices/README.md`).
- `?voices=off` gives every engine the plain voice, so the two can be heard against each other.

### After the user listened (2026-12-25)

Heard on the Ashby Belle from the cab: great at low speed; at about 75 km/h (13 beats a second)
it turned to noise, with measured voices on or off. Renders showed two things arriving there
together: the wheel rumble, plain low noise, had come within 3 dB of the exhaust, and the four
beats of a turn were alike and evenly spaced. A throwaway build let four changes be switched
while running. Kept: the rumble at half its level, and a gallop (the beats of a turn unequal in
strength and spacing, coming in between 4 and 8 beats a second). Rejected: shorter, sharper,
brighter beats at speed, which sounded "clappy". Asked for later: more rail-joint clank.

The gallop's figures are invented, not measured: the one departure from "every number comes
from a recording", made because the ear needed it and no recording at speed has been measured.
It applies to every voice, the plain one too. A measured pattern, when there is one, belongs in
the entry, one place for each beat of a turn.

### A whistle from its dimensions (2026-12-25)

The user found a public chart of steam whistle chamber lengths with a rule for turning a
length into a note. That is a second way to a real engine's voice, with no recording: an
entry's whistle may be `calculated` (document, rule, chamber lengths) and then holds only its
notes; the rest is the plain whistle's. First one: the Milwaukee Road 6-chime, pinned to the
Copper Kestrel after the user heard it in a listening build and preferred it. This is a small
step on route 3 (working a sound out from the engine) inside route 2's catalogue.
