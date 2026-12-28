#!/usr/bin/env bash
# Usage: tools/build-site.sh <out-dir> [<from-dir>]
# Makes the public copy of the game in <out-dir> (which must not exist) from the game's files in
# <from-dir> (default: this repo's working tree). Used by Vercel (vercel.json: the build of a push
# to main, served from dist/) and by tools/make-demo.sh (from the last commit, zipped).
#
# - Only the game goes in: index.html, src, packs, assets, voices, and the licences (LICENSE,
#   LICENSE-CC-BY-SA-4.0, LICENSING.md).
# - three.js is copied to lib/three/ and the copy's import map pointed there: hosts do not serve a
#   folder named node_modules (tmp.now dropped it on upload; Vercel does not serve it).
# - The model of train-br01 (29 MB, an early import test, not a default) is left out; the rest of the
#   pack goes in, for the picture on its card.
# - Fails if anything private got in: dot-files, scratch/, tools/, generators/, memory/, node_modules.
set -euo pipefail
repo="$(cd "$(dirname "$0")/.." && pwd)"
out=${1:?usage: tools/build-site.sh <out-dir> [<from-dir>]}
from=${2:-$repo}

[ -f "$repo/node_modules/three/build/three.module.js" ] || { echo "three.js missing: run npm install" >&2; exit 1; }
[ -e "$out" ] && { echo "$out already exists" >&2; exit 1; }
mkdir -p "$out"

(cd "$from" && tar -c index.html src packs assets voices LICENSE LICENSE-CC-BY-SA-4.0 LICENSING.md) | tar -x -C "$out"
rm -f "$out/packs/train-br01/model.glb"

mkdir -p "$out/lib/three/examples"
cp -r "$repo/node_modules/three/build" "$repo/node_modules/three/LICENSE" "$out/lib/three/"
cp -r "$repo/node_modules/three/examples/jsm" "$out/lib/three/examples/"
sed -i 's#\./node_modules/three/#./lib/three/#g' "$out/index.html"

# Checks: the import map moved, three is where it points, nothing private came along.
grep -q '"three": "./lib/three/build/three.module.js"' "$out/index.html" || { echo "import map not repointed" >&2; exit 1; }
if grep -rl node_modules "$out/index.html" "$out/src" >/dev/null; then echo "node_modules still referenced" >&2; exit 1; fi
[ -f "$out/lib/three/build/three.module.js" ] && [ -d "$out/lib/three/examples/jsm" ] || { echo "three.js not copied" >&2; exit 1; }
bad=$(cd "$out" && find . -mindepth 1 \( -name '.*' -o -name node_modules -o -path './scratch*' -o -path './tools*' \
  -o -path './generators*' -o -path './memory*' \) -print | head -5)
[ -z "$bad" ] || { echo "private files in the copy: $bad" >&2; exit 1; }
# Every engine's picture for its card came along.
for p in "$from"/packs/*/portrait.png; do
  [ -e "$p" ] || continue   # (a source with no picture at all: the pattern stands for itself)
  [ -f "$out/${p#"$from"/}" ] || { echo "portrait not in the copy: ${p#"$from"/}" >&2; exit 1; }
done

echo "site: $out ($(find "$out" -type f | wc -l) files, $(du -sh "$out" | cut -f1))"
