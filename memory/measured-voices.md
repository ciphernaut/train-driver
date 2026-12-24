---
name: measured-voices
description: Recordings we may not use as assets may still be measured; only numbers and their source are kept, in a CC0 catalogue
metadata:
  type: project
---

Recordings of real steam engines that are not licensed for use as assets (anything other than
CC0 or CC-BY) may still be **measured**: a few numbers describing the exhaust, whistle and hiss
are written into the catalogue `voices/`, the recording itself is never committed, and the
catalogue is CC0. The user chose this on 2026-12-24/25, with these rules:

- Measurable: any Creative Commons licence (including NC and ND) and public domain. Not
  measurable: recordings whose terms forbid such use (personal-use-only, such as the BBC Sound
  Effects licence; sites that forbid analysis). All rights reserved: only with the owner's
  permission, recorded in the entry.
- Provenance on every item: each part of an entry names its recording (site, address, title,
  author, licence, date fetched) and the seconds used.
- An entry stays a description: at most 60 numbers in its parts, no list longer than 12.
- An engine with no entry for its own real class takes the nearest catalogued one, worked out
  from facts (cylinders, driving wheels), so new recordings change the matches by themselves.

**Why:** to preserve what is left of the steam era's sound and make it freely usable by anyone.
Most recordings cannot be shared; a measurement can.

**How to apply:** when adding or changing a voice follow `voices/README.md`; never commit or
serve a recording that was only measured; never grow an entry towards something that could
rebuild the recording (spectrograms, sampled envelopes, trained models). Recordings *played*
in the game are still assets under the CC0/CC-BY rule.
