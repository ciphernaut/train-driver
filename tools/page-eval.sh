#!/usr/bin/env bash
# Usage: tools/page-eval.sh '<query string>' <script.js>
# Runs a script inside the loaded game. Starts headless Chrome on it as tools/shot.sh does (its
# own --user-data-dir under scratch/), waits for window.game, then runs the script file as the
# body of an async function in the page and prints what it returns as JSON. Exits 1 on an
# exception in the page, or after two minutes. Needs the dev server on :8123 (or on $PORT).
set -euo pipefail
cd "$(dirname "$0")/.."
port=${PORT:-8123}
curl -sf -o /dev/null "http://127.0.0.1:$port/index.html" || { echo "no dev server on port $port"; exit 1; }
q=${1:-} script=$2
[ -f "$script" ] || { echo "no such script: $script"; exit 1; }
log=scratch/page-eval.log
google-chrome --headless=new --no-sandbox --enable-gpu --ignore-gpu-blocklist \
  --use-angle=vulkan --enable-features=Vulkan --user-data-dir="$PWD/scratch/chrome-eval" \
  --remote-debugging-port=0 --window-size=1280,720 --enable-logging=stderr \
  "http://127.0.0.1:$port/?$q" >/dev/null 2>"$log" &
pid=$!
status=0
node tools/page-eval.mjs "$log" "$script" || status=$?
kill "$pid" 2>/dev/null || true
exit $status
