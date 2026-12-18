#!/bin/bash
# The public instructions use --github. No argument registers a persistent development checkout.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
case "${1:-}" in
  --github|--check|'') ;;
  *) fail "Usage: bash scripts/install.sh [--github|--check]" ;;
esac
[[ "$(uname -s)" == Darwin ]] || fail "This beta supports macOS only."
if [[ "${1:-}" == --github ]]; then
  git --version >/dev/null 2>&1 || fail "Install Git or run xcode-select --install first."
fi
source "$root/plugins/thread-notes/run.sh"
runtime="$(session_note_node)"
"$runtime" "$root/scripts/check.mjs"
exec "$runtime" "$root/scripts/install.mjs" "${1:-}"
