#!/usr/bin/env bash
# Usage: PORT=<port> tools/portrait.sh <pack id>... | all
# Takes the picture on an engine's card from the pack's own model (tools/portrait.html): writes
# packs/<id>/portrait.png and notes the model it was made from in tools/portraits.json. Run it after
# every change to an engine's model. `all` is every engine in src/roster.js.
# Needs this checkout's dev server, on :8123 or $PORT. Prints a line a pack; exits 1 if any failed.
set -euo pipefail
cd "$(dirname "$0")/.."
[ $# -gt 0 ] || { echo "usage: PORT=<port> tools/portrait.sh <pack id>... | all" >&2; exit 1; }
ids=("$@")
[ "$*" = all ] && mapfile -t ids < <(node --input-type=module -e "import { ROSTER } from './src/roster.js'; console.log(Object.keys(ROSTER).join('\n'))")
[ ${#ids[@]} -gt 0 ] || { echo "no engines read from src/roster.js" >&2; exit 1; }   # mapfile hides node's failure
mkdir -p scratch/portraits

chrome=
# Stops the Chrome this script started, and waits until it is gone: the next one uses its profile.
stop_chrome() {
  [ -n "$chrome" ] || return 0
  kill "$chrome" 2>/dev/null || true
  for _ in $(seq 40); do kill -0 "$chrome" 2>/dev/null || break; sleep 0.25; done
  kill -KILL "$chrome" 2>/dev/null || true
  wait "$chrome" 2>/dev/null || true
  chrome=
}
trap stop_chrome EXIT

failed=0
for id in "${ids[@]}"; do
  model="packs/$id/model.glb" said="scratch/portraits/$id.done"
  [ -f "$model" ] || { echo "$id: FAILED: no $model"; failed=1; continue; }
  hash=$(sha256sum "$model" | cut -d' ' -f1)          # before the picture: a model changed meanwhile is caught by the test
  rm -f "$said"
  google-chrome --headless=new --no-sandbox --enable-gpu --ignore-gpu-blocklist \
    --use-angle=vulkan --enable-features=Vulkan --user-data-dir="$PWD/scratch/chrome-portrait" \
    --remote-debugging-port=0 \
    "http://127.0.0.1:${PORT:-8123}/tools/portrait.html?id=$id" >/dev/null 2>&1 &
  chrome=$!
  for _ in $(seq 120); do [ -s "$said" ] && break; sleep 0.5; done
  stop_chrome
  node - "$id" "$hash" "$said" "${PORT:-8123}" <<'JS' || failed=1
const fs = require('node:fs'), [id, hash, said, port] = process.argv.slice(2), list = 'tools/portraits.json';
const fail = why => { console.log(`${id}: FAILED: ${why}`); process.exit(1); };
if (!fs.existsSync(said)) fail(`no .done from the page on port ${port} within 60 s: is this checkout's dev server there?`);
const { error, triangles } = JSON.parse(fs.readFileSync(said, 'utf8'));
if (error) fail(error);
const made = { ...(fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, 'utf8')) : {}), [id]: hash };
fs.writeFileSync(list, JSON.stringify(Object.fromEntries(Object.entries(made).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2) + '\n');
console.log(`${id}: packs/${id}/portrait.png, ${triangles} triangles, ${fs.statSync(`packs/${id}/portrait.png`).size} bytes`);
JS
done
exit $failed
