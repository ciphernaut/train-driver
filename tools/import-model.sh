#!/usr/bin/env bash
# Usage: tools/import-model.sh <source.glb under the project> <pack-id> <length-m> [flip|noflip] [drop-regex]
# Needs the dev server running on :8123. Writes packs/<pack-id>/model.glb and import-result.json.
set -euo pipefail
cd "$(dirname "$0")/.."
src=$1 id=$2 len=$3 flip= drop=
[ "${4:-}" = flip ] && flip='&flip=1'
[ -n "${5:-}" ] && drop="&drop=$5"
mkdir -p "packs/$id" scratch
rm -f "packs/$id/import-result.json"
google-chrome --headless=new --no-sandbox --enable-gpu --ignore-gpu-blocklist \
  --use-angle=vulkan --enable-features=Vulkan --user-data-dir="$PWD/scratch/chrome-import" \
  --remote-debugging-port=0 \
  "http://127.0.0.1:8123/tools/import-model.html?src=/$src&id=$id&length=$len$flip$drop" >/dev/null 2>&1 &
pid=$!
for _ in $(seq 120); do [ -f "packs/$id/import-result.json" ] && break; sleep 0.5; done
kill "$pid" 2>/dev/null || true
cat "packs/$id/import-result.json"; echo
ls -la "packs/$id/model.glb"
