#!/bin/bash
# Used by the installer and on every MCP start. Keep stdout clean for JSON-RPC.
set -euo pipefail
session_note_node() {
  local app=/Applications/ChatGPT.app/Contents/Resources candidate
  local candidates=("$app/node" "$app/cua_node/bin/node")
  if [[ "${1:-}" != --bundled ]]; then
    candidates+=("$(type -P node || true)" /opt/homebrew/bin/node /usr/local/bin/node)
  fi
  for candidate in "${candidates[@]}"; do
    [[ -x "$candidate" && -f "$candidate" ]] || continue
    if "$candidate" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 && typeof require("node:sqlite").DatabaseSync === "function" ? 0 : 1)' </dev/null >/dev/null 2>&1; then
      printf '%s\n' "$candidate"
      return 0
    fi
  done
  echo "Session Note: Update ChatGPT in /Applications. A compatible Node.js runtime with SQLite is required." >&2
  return 1
}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  runtime="$(session_note_node)"
  exec "$runtime" "$(dirname "$0")/server.cjs"
fi
