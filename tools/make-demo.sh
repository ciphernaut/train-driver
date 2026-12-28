#!/usr/bin/env bash
# Usage: tools/make-demo.sh
# Builds a copy of the game to upload to an external static host as a public demo, and a zip of it:
# scratch/demo-<time>/ and scratch/demo-<time>.zip. Never deletes anything; remove old copies by hand.
#
# Only committed work goes in (git archive HEAD); tools/build-site.sh makes the copy (three.js moved
# out of node_modules, train-br01's model left out, nothing private) and is what Vercel builds on a push to main.
#
# Publishing is the user's step. Never put this machine on the internet to show it (no tunnels):
# see memory/public-demo-external-host.md.
set -euo pipefail
cd "$(dirname "$0")/.."

out="scratch/demo-$(date +%Y%m%d-%H%M%S)"
[ -e "$out" ] && { echo "$out already exists" >&2; exit 1; }
stage="$out.src"
mkdir -p "$stage"
git archive HEAD index.html src packs assets voices LICENSE LICENSE-CC-BY-SA-4.0 LICENSING.md | tar -x -C "$stage"
tools/build-site.sh "$out" "$stage"
rm -r "$stage"

(cd "$out" && zip -qr "../$(basename "$out").zip" .)
echo "copy: $out ($(find "$out" -type f | wc -l) files, $(du -sh "$out" | cut -f1)); largest:"
find "$out" -type f -printf '%s %P\n' | sort -n | tail -1 | awk '{printf "  %s (%.1f MB)\n", $2, $1/1048576}'
echo "zip:  $out.zip ($(du -h "$out.zip" | cut -f1))"
