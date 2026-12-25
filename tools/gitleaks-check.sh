#!/usr/bin/env bash
# Secrets check: run before every push (`npm run secrets`). Fails if gitleaks finds anything in
#   1. every commit on every branch (git log --all),
#   2. what is staged and what is changed but not staged in tracked files.
# Git-ignored files (.env, scratch/, node_modules/) are not scanned: they never leave this machine.
#
# Install the hooks (local to this clone, not committed config):
#   ln -sf ../../tools/hooks/pre-commit .git/hooks/pre-commit
#   ln -sf ../../tools/hooks/pre-push   .git/hooks/pre-push
set -euo pipefail
# The config sits beside this script's own copy, so a worktree whose branch predates it is still checked.
CONF="$(cd "$(dirname "$(readlink -f "$0")")/.." && pwd)/.gitleaks.toml"
cd "$(git rev-parse --show-toplevel)"

GITLEAKS=$(command -v gitleaks || echo "$HOME/.local/bin/gitleaks")
[ -x "$GITLEAKS" ] || { echo "gitleaks not found (install it, or put it on PATH)" >&2; exit 2; }

mode=${1:-all}   # all | staged
status=0
if [ "$mode" = all ]; then
  "$GITLEAKS" git --no-banner --redact --config "$CONF" --log-opts="--all" . || status=1
  git diff HEAD | "$GITLEAKS" stdin --no-banner --redact --config "$CONF" || status=1
else
  git diff --cached | "$GITLEAKS" stdin --no-banner --redact --config "$CONF" || status=1
fi
[ $status -eq 0 ] && echo "gitleaks: clean ($mode)" || echo "gitleaks: LEAKS FOUND ($mode)" >&2
exit $status
