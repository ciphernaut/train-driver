#!/usr/bin/env bash
# Usage: tools/check-alone.sh
# Checks that a vehicle whose pack says it does not couple is left alone: the trolley
# (train-loco-prop, "couples": false) must not couple, the yard must not book it for an
# exchange nor let it take wagons in tow, a hard hit on a cut of wagons must still be an
# accident, and ?consist= must leave it out when it is asked for as a wagon and drop the
# wagons when it is the engine. Runs the two page scripts in tools/alone/ (through
# tools/page-eval.sh, into a throwaway page) and checks what they return with
# tools/alone/check.mjs, which prints one PASS or FAIL line per case. Exits non-zero on any
# FAIL. Needs the dev server on :8123 (or on $PORT).
set -euo pipefail
cd "$(dirname "$0")/.."
port=${PORT:-8123}
curl -sf -m 3 -o /dev/null "http://127.0.0.1:$port/index.html" || { echo "no dev server on port $port"; exit 1; }
mkdir -p scratch/alone
run() { # <name> <query> <script>
  if ! PORT=$port tools/page-eval.sh "$2" "$3" > "scratch/alone/$1.json"; then
    echo "FAIL $1 (tools/page-eval.sh on it; see scratch/page-eval.log)"
    exit 1
  fi
}
run yard 'loco=train-loco-prop&trains=1&crane=off' tools/alone/yard-couples.js
run consist-wagon 'loco=train-loco-pacific&consist=train-wagon-van,train-loco-prop,train-wagon-flat-timber&trains=1&crane=off' tools/alone/yard-consist.js
run consist-engine 'loco=train-loco-prop&consist=train-wagon-van,train-wagon-flat-timber&trains=1&crane=off' tools/alone/yard-consist.js
node tools/alone/check.mjs scratch/alone/yard.json scratch/alone/consist-wagon.json scratch/alone/consist-engine.json
