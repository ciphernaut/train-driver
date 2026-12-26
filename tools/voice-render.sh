#!/usr/bin/env bash
# Usage: tools/voice-render.sh <engine pack id> <exhaust|whistle|hiss|drone|mix> [speed m/s=8] [throttle=0.7] [secs=6]
# Renders that part of the engine's voice as the game plays it (src/sound.js, offline, nothing else
# sounding) to scratch/voices/<engine>-<part>.wav, and prints scratch/voices/<engine>-<part>.json:
# whose voice it was, the --scale to give `tools/measure_voice.py --compare`, the beat rate to expect.
# `drone` is the engine's continuous voice (src/voices.js): what follows the machine (src/drive.js),
# not the wheels. TRY=<drive>:<variant> asks to hear that variant (it goes on the page as ?try=, so
# it is not saved) and puts -<variant> on the output name; NAME=<suffix> only puts -<suffix> on the
# name, so two renders do not overwrite one another (e.g. BLOW=1 NAME=lift keeps the blown render
# beside the closed control). BLOW=1 sends &blow=1 to the page and feeds the driven stand-in
# safetyOpen, opening the atomic engine's valve roar for that render only.
# Needs the dev server on :8123 (or on $PORT). VOICES=<folder> uses another catalogue than voices/;
# PIN=<entry id> gives the engine that entry's voice for this render, whatever the facts say.
# SEED=<integer> seeds the page's random numbers before anything is imported, so two renders of the
#   same part come out the same: it must be set for a render that is compared or kept (baseline.sh).
# `mix` (stereo) is the whole of one train's sound as the game mixes it: exhaust, hiss, rumble, rail
#   joints and wind, from a camera that starts 60 m to one side and ahead and passes it at 20 m/s.
set -euo pipefail
cd "$(dirname "$0")/.."
port=${PORT:-8123}
curl -sf -o /dev/null "http://127.0.0.1:$port/index.html" || { echo "no dev server on port $port"; exit 1; }
engine=$1 part=$2 speed=${3:-8} throttle=${4:-0.7} secs=${5:-6}
try_q=''                                        # the test page opens its whistle box for any ?try=
[ -n "${TRY:-}" ] && try_q="&try=$TRY"          # at all, so ask only when a variant is asked for
blow_q=''                                       # BLOW=1 opens the driven stand-in's valves
[ "${BLOW:-}" = "1" ] && blow_q='&blow=1'
name="scratch/voices/$engine-$part${TRY:+-${TRY##*:}}${NAME:+-$NAME}"
mkdir -p scratch/voices; rm -f "$name.wav" "$name.json"
google-chrome --headless=new --no-sandbox --user-data-dir="$PWD/scratch/chrome-voice" --remote-debugging-port=0 \
  "http://127.0.0.1:$port/tools/voice-test.html?engine=$engine&part=$part&speed=$speed&throttle=$throttle&secs=$secs&voices=${VOICES:-voices/}&pin=${PIN:-}${try_q}${blow_q}&seed=${SEED:-}&out=$name.wav" \
  >/dev/null 2>"$name.log" &
pid=$!
for _ in $(seq 120); do [ -f "$name.json" ] && break; sleep 0.5; done
kill "$pid" 2>/dev/null || true
[ -f "$name.json" ] || { echo "NO RENDER (see $name.log)"; exit 1; }
cat "$name.json"; echo
! grep -q '"error"' "$name.json"
