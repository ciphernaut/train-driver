#!/usr/bin/env bash
# Usage: tools/shot.sh <name> '<query string>'   e.g. tools/shot.sh br01-side 'cam=side&s=300&pack=train-br01'
# Needs the dev server on :8123 (or on $PORT). Saves scratch/shots/<name>.png after the scene has fully loaded:
# the 3D view alone. scratch/shots/<name>.page.png is the whole page, with buttons and panels.
# It waits a minute for the frame; WAIT=<half seconds> waits longer (a long warp in a big world).
# SIZE=<width,height> sets the window size (default 1280,720, which the baseline pictures depend
# on: leave it alone unless a taller still is wanted, to show a whole panel).
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1 q=${2:-}
# A query that names no scene gets Ashby Vale (the game itself now opens a new player in the third
# world; every documented check and the baseline are of the first).
case "&$q" in *"&scene="*) ;; *) q="scene=scene-ashby-vale${q:+&$q}" ;; esac
mkdir -p scratch/shots; rm -f "scratch/shots/$name.done" "scratch/shots/$name.png"
google-chrome --headless=new --no-sandbox --enable-gpu --ignore-gpu-blocklist \
  --use-angle=vulkan --enable-features=Vulkan --user-data-dir="$PWD/scratch/chrome-shot" \
  --remote-debugging-port=0 --window-size=${SIZE:-1280,720} --enable-logging=stderr \
  "http://127.0.0.1:${PORT:-8123}/?shot=$name&$q" >/dev/null 2>"scratch/shots/$name.log" &
pid=$!
for _ in $(seq "${WAIT:-120}"); do [ -f "scratch/shots/$name.done" ] && break; sleep 0.5; done
[ -f "scratch/shots/$name.done" ] && { node tools/page-shot.mjs "scratch/shots/$name.log" "scratch/shots/$name.page.png" || echo "no page picture"; }
kill "$pid" 2>/dev/null || true
wait "$pid" 2>/dev/null || true   # the next shot reuses the same profile folder
grep CONSOLE "scratch/shots/$name.log" | grep -v ReadPixels | cut -c1-300 | head -5 || true
cat "scratch/shots/$name.done" 2>/dev/null && echo || echo "NO FRAME SAVED"
