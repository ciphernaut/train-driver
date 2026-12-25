#!/usr/bin/env bash
# Usage: tools/make-demo.sh
# Builds a copy of the game to upload to an external static host as a public demo, and a zip of it:
# scratch/demo-<time>/ and scratch/demo-<time>.zip. Never deletes anything; remove old copies by hand.
#
# - Only committed work goes in (git archive HEAD): index.html, src, packs, assets, voices.
# - three.js is copied to lib/three/ and the copy's import map pointed there: hosts drop a folder
#   named node_modules on upload (tmp.now did, and nothing loaded).
# - train-br01 (29 MB, an early import test, not a default) is left out.
# - Fails if anything private got in: dot-files, scratch/, tools/, generators/, memory/, node_modules.
#
# Publishing is the user's step. Never put this machine on the internet to show it (no tunnels):
# see memory/public-demo-external-host.md.
set -euo pipefail
cd "$(dirname "$0")/.."

[ -f node_modules/three/build/three.module.js ] || { echo "three.js missing: run npm install" >&2; exit 1; }
out="scratch/demo-$(date +%Y%m%d-%H%M%S)"
[ -e "$out" ] && { echo "$out already exists" >&2; exit 1; }
mkdir -p "$out"

git archive HEAD index.html src packs assets voices | tar -x -C "$out"
rm -r "$out/packs/train-br01"

mkdir -p "$out/lib/three/examples"
cp -r node_modules/three/build node_modules/three/LICENSE "$out/lib/three/"
cp -r node_modules/three/examples/jsm "$out/lib/three/examples/"
sed -i 's#\./node_modules/three/#./lib/three/#g' "$out/index.html"

# Checks: the import map moved, three is where it points, nothing private came along.
grep -q '"three": "./lib/three/build/three.module.js"' "$out/index.html" || { echo "import map not repointed" >&2; exit 1; }
if grep -rl node_modules "$out/index.html" "$out/src" >/dev/null; then echo "node_modules still referenced" >&2; exit 1; fi
[ -f "$out/lib/three/build/three.module.js" ] && [ -d "$out/lib/three/examples/jsm" ] || { echo "three.js not copied" >&2; exit 1; }
bad=$(cd "$out" && find . -mindepth 1 \( -name '.*' -o -name node_modules -o -path './scratch*' -o -path './tools*' \
  -o -path './generators*' -o -path './memory*' \) -print | head -5)
[ -z "$bad" ] || { echo "private files in the copy: $bad" >&2; exit 1; }

(cd "$out" && zip -qr "../$(basename "$out").zip" .)
echo "copy: $out ($(find "$out" -type f | wc -l) files, $(du -sh "$out" | cut -f1)); largest:"
find "$out" -type f -printf '%s %P\n' | sort -n | tail -1 | awk '{printf "  %s (%.1f MB)\n", $2, $1/1048576}'
echo "zip:  $out.zip ($(du -h "$out.zip" | cut -f1))"
