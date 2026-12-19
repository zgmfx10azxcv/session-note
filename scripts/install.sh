#!/bin/bash
# --managed installs from the temporary curl download. No arguments: development checkout.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
[[ "$(uname -s)" == Darwin ]] || fail "This beta supports macOS only."
source "$root/plugins/thread-notes/run.sh"
case "${1:-}" in
  --managed) runtime="$(session_note_node --bundled)" ;;
  --check|'') runtime="$(session_note_node)" ;;
  *) fail "Usage: bash scripts/install.sh [--managed|--check]" ;;
esac
"$runtime" "$root/scripts/check.mjs"
exec "$runtime" "$root/scripts/install.mjs" "${1:-}"
