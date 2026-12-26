#!/usr/bin/env bash
# The proof that the engines are unchanged: what they do is recorded once, and checked again after
# a change to src/. Usage (the dev server must be running, on $PORT or :8123):
#   PORT=8124 tools/baseline.sh record    # fill scratch/baseline/ (refuses if one is already there)
#   PORT=8124 tools/baseline.sh add-atomic # add only the atomic engine's four items to an existing record
#   PORT=8124 tools/baseline.sh check     # make the same set afresh and compare, item by item
# Shots are taken with ?step=0 (src/main.js: the world is held still after the warp, so the frame
# saved is the state the warp left) and with ?time=12 (the clock stopped at noon: the sun would
# otherwise move with the wall clock between the record and the check), and renders with SEED=7,
# so the same numbers come out every time. Pictures may differ a little (the encoder): up to a
# hundred-thousandth of the pixels (one stray pixel has shown up, twice, on this shared machine,
# with the state the same), as recorded in scratch/baseline/most.txt written by `record`. Sounds
# are not compared byte for byte either: rounding in Chrome's offline render moves a few samples
# by one step, so tools/same-sound.py allows that (same length and format, no sample off by more
# than 1 step, at most 0.5% of samples differing at all). Because the WAV is peak-normalised,
# their saved pre-normalisation peaks are compared too (within 0.1%).
set -euo pipefail
cd "$(dirname "$0")/.."
port=${PORT:-8123}
curl -sf -o /dev/null "http://127.0.0.1:$port/index.html" || { echo "no dev server on port $port"; exit 1; }

# name|query|WAIT (half seconds to wait for the frame)
shots=(
  'run|yard=off&crane=off&trains=4&warp=900&time=12&cam=chase&step=0|600'
  'drive|s=1680&drive=1&trains=1&yard=off&crane=off&warp=60&time=12&step=0|180'
  'wreck|s=1560&speed=54&drive=0.6&trains=1&crane=off&yard=off&warp=20&time=12&step=0|180'
  'gear-pacific|loco=train-loco-pacific&s=1710&trains=1&yard=off&crane=off&warp=4&time=12&cam=side&step=0|120'
  'gear-garratt|loco=train-loco-garratt&s=1710&trains=1&yard=off&crane=off&warp=4&time=12&cam=side&step=0|120'
  'gear-soviet|loco=train-loco-soviet&s=1710&trains=1&yard=off&crane=off&warp=4&time=12&cam=side&step=0|120'
  'prop-drive|loco=train-loco-prop&trains=1&yard=off&crane=off&drive=1&warp=20&time=12&cam=side&step=0|120'
  'prop-auto|loco=train-loco-prop&trains=2&yard=off&crane=off&warp=300&time=12&cam=side&step=0|120'
  'prop-wreck|loco=train-loco-prop&trains=1&yard=off&crane=off&drive=1&points=fastIn:straight&warp=110&time=12&cam=orbit&step=0|120'
  'turbine-drive|loco=train-loco-turbine&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=12&cam=side&step=0|120'
)
# The atomic engine's own rows, kept apart so add-atomic can add only these to an old record.
atomic_shots=(
  'atomic-drive|loco=train-loco-atomic&n=0&trains=1&yard=off&crane=off&drive=1&warp=30&time=12&cam=side&step=0|120'
)
# name|engine|part|speed m/s|throttle|TRY   (all rendered with SEED=7)
renders=(
  'saddle-exhaust|train-loco-saddle|exhaust|1.61|'
  'pacific-exhaust|train-loco-pacific|exhaust|12|1'
  'garratt-exhaust|train-loco-garratt|exhaust|6|'
  'steampunk-whistle|train-loco-steampunk|whistle||'
  'pacific-hiss|train-loco-pacific|hiss||'
  'crane-exhaust|train-crane-steam|exhaust|8|1'
  'pacific-mix|train-loco-pacific|mix|12|0.7'
  'garratt-mix|train-loco-garratt|mix|8|0.7'
  'prop-drone-putter|train-loco-prop|drone|0|1|prop:putter'
  'prop-drone-rasp|train-loco-prop|drone|0|1|prop:rasp'
  'prop-drone-idle|train-loco-prop|drone|0|0|prop:drone'
  'prop-mix|train-loco-prop|mix|30|1'
  'turbine-drone|train-loco-turbine|drone|25|1|turbine:whine'
)
atomic_renders=(
  'atomic-drone|train-loco-atomic|drone|0|1|atomic:pulse'
  'atomic-exhaust|train-loco-atomic|exhaust|2.25|1'
  'atomic-mix|train-loco-atomic|mix|10|1'
)
all_shots=("${shots[@]}" "${atomic_shots[@]}")
all_renders=("${renders[@]}" "${atomic_renders[@]}")

require_view() {  # require_view <name> <done>: the leading vehicle must be in the shot
  node -e '
    const fs = require("node:fs");
    const [name, file] = process.argv.slice(1);
    let v = null;
    try { v = JSON.parse(fs.readFileSync(file, "utf8")).view; } catch {}
    const ok = v && v.inFront === true
      && Number.isFinite(v.distanceM) && v.distanceM <= 80
      && Number.isFinite(v.x) && v.x >= 0.1 && v.x <= 0.9
      && Number.isFinite(v.y) && v.y >= 0.1 && v.y <= 0.9;
    if (!ok) { console.log(`FAIL ${name} view ${JSON.stringify(v)}`); process.exit(1); }
  ' "$1" "$2"
}

make_set() {  # make_set <directory> [atomic]: make the set, or only the atomic rows, copied in under its name
  local dir=$1 which=${2:-all} name q wait engine part speed throttle try s r
  local -a srows rrows
  if [ "$which" = atomic ]; then
    srows=("${atomic_shots[@]}")
    rrows=("${atomic_renders[@]}")
  else
    srows=("${all_shots[@]}")
    rrows=("${all_renders[@]}")
  fi
  mkdir -p "$dir"
  for s in "${srows[@]}"; do
    IFS='|' read -r name q wait <<< "$s"
    WAIT=$wait tools/shot.sh "$name" "$q"
    require_view "$name" "scratch/shots/$name.done"
    cp "scratch/shots/$name.png" "$dir/$name.png"
    cp "scratch/shots/$name.done" "$dir/$name.done"
  done
  for r in "${rrows[@]}"; do
    IFS='|' read -r name engine part speed throttle try <<< "$r"
    speed=${speed:-8} throttle=${throttle:-0.7}
    suffix=${try:+-${try##*:}}          # scratch/voices carries the variant only when TRY asked for one
    TRY=${try:-} NAME='' SEED=7 BLOW= tools/voice-render.sh "$engine" "$part" "$speed" "$throttle"
    cp "scratch/voices/$engine-$part$suffix.wav" "$dir/$name.wav"
    cp "scratch/voices/$engine-$part$suffix.json" "$dir/$name.json"
  done
}

case ${1:-} in
  record)
    [ ! -e scratch/baseline ] || { echo "scratch/baseline is already there: tools/baseline.sh check compares against it"; exit 1; }
    make_set scratch/baseline
    echo 1e-5 > scratch/baseline/most.txt
    echo "recorded in scratch/baseline (most.txt holds 1e-5: one pixel in a hundred thousand may differ)"
    ;;
  add-atomic)
    [ -f scratch/baseline/most.txt ] || { echo "scratch/baseline/most.txt is missing"; exit 1; }
    missing=0 pairs=0
    for s in "${shots[@]}"; do
      IFS='|' read -r name q wait <<< "$s"
      for ext in png done; do
        [ -f "scratch/baseline/$name.$ext" ] || { echo "scratch/baseline/$name.$ext is missing"; missing=1; }
      done
      pairs=$((pairs + 1))
    done
    for r in "${renders[@]}"; do
      IFS='|' read -r name engine part speed throttle try <<< "$r"
      for ext in wav json; do
        [ -f "scratch/baseline/$name.$ext" ] || { echo "scratch/baseline/$name.$ext is missing"; missing=1; }
      done
      pairs=$((pairs + 1))
    done
    [ "$pairs" -eq 23 ] || { echo "expected 23 existing pairs, found $pairs"; exit 1; }
    [ "$missing" -eq 0 ] || { echo "scratch/baseline is incomplete: refusing to add"; exit 1; }
    for s in "${atomic_shots[@]}"; do
      IFS='|' read -r name q wait <<< "$s"
      for ext in png done; do
        if [ -e "scratch/baseline/$name.$ext" ] || [ -L "scratch/baseline/$name.$ext" ]; then
          echo "refusing: scratch/baseline/$name.$ext already exists"; exit 1
        fi
      done
    done
    for r in "${atomic_renders[@]}"; do
      IFS='|' read -r name engine part speed throttle try <<< "$r"
      for ext in wav json; do
        if [ -e "scratch/baseline/$name.$ext" ] || [ -L "scratch/baseline/$name.$ext" ]; then
          echo "refusing: scratch/baseline/$name.$ext already exists"; exit 1
        fi
      done
    done
    rm -rf scratch/baseline-atomic
    make_set scratch/baseline-atomic atomic
    for s in "${atomic_shots[@]}"; do
      IFS='|' read -r name q wait <<< "$s"
      cp "scratch/baseline-atomic/$name.png" "scratch/baseline/$name.png"
      cp "scratch/baseline-atomic/$name.done" "scratch/baseline/$name.done"
    done
    for r in "${atomic_renders[@]}"; do
      IFS='|' read -r name engine part speed throttle try <<< "$r"
      cp "scratch/baseline-atomic/$name.wav" "scratch/baseline/$name.wav"
      cp "scratch/baseline-atomic/$name.json" "scratch/baseline/$name.json"
    done
    echo "added 4 items to scratch/baseline (27 items in all)"
    ;;
  check)
    most=$(cat scratch/baseline/most.txt 2>/dev/null || echo 0)
    rm -rf scratch/baseline-now
    make_set scratch/baseline-now
    fail=0
    for s in "${all_shots[@]}"; do
      IFS='|' read -r name q wait <<< "$s"
      a="scratch/baseline/$name" b="scratch/baseline-now/$name"
      : > scratch/state.diff; : > scratch/picture.diff
      if node tools/same-state.mjs "$a.done" "$b.done" > scratch/state.diff 2>&1 \
         && uv run tools/same-picture.py "$a.png" "$b.png" --most "$most" > scratch/picture.diff 2>&1; then
        echo "PASS $name"
      else
        echo "FAIL $name"
        sed 's/^/  /' scratch/state.diff scratch/picture.diff | grep -v '^  $' || true
        fail=1
      fi
    done
    for r in "${all_renders[@]}"; do
      IFS='|' read -r name engine part speed throttle try <<< "$r"
      : > scratch/sound.diff
      if uv run tools/same-sound.py "scratch/baseline/$name.wav" "scratch/baseline-now/$name.wav" \
           --json-a "scratch/baseline/$name.json" --json-b "scratch/baseline-now/$name.json" > scratch/sound.diff 2>&1; then
        echo "PASS $name"
      else
        echo "FAIL $name"
        sed 's/^/  /' scratch/sound.diff | grep -v '^  $' || true
        fail=1
      fi
    done
    [ "$fail" -eq 0 ]
    ;;
  *) echo "usage: tools/baseline.sh record|add-atomic|check (the dev server on \$PORT or :8123)"; exit 2 ;;
esac
