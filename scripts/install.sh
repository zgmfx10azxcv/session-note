#!/bin/bash
# Run from a stable location. No sudo, package downloads or shell profile edits.
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd -P)"
market=local-thread-notes
plugin=thread-notes@local-thread-notes
fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
case "${1:-}" in
  --check|'') ;;
  *) fail "Usage: bash scripts/install.sh [--check]" ;;
esac
[[ "$(uname -s)" == Darwin ]] || fail "This beta supports macOS only."
command -v node >/dev/null || fail "Install Node.js 24 or newer and reopen Terminal."
node -e 'if (Number(process.versions.node.split(".")[0])<24) process.exit(1); require("node:sqlite")' || fail "Node.js 24+ with node:sqlite is required."
command -v codex >/dev/null || fail "Install the Codex CLI and reopen Terminal."
codex plugin add --help >/dev/null || fail "Update the Codex CLI to a version with plugin support."
[[ -x /Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex || -x /opt/homebrew/bin/codex ]] || fail "Cannot find the supported desktop engine. Check the ChatGPT app in /Applications."
node "$root/scripts/check.mjs"
sources="$(codex plugin marketplace list --json)" || fail "Cannot read the configured marketplaces."
state="$(printf '%s' "$sources" | node -e '
 const fs=require("node:fs");
 const {marketplaces}=JSON.parse(fs.readFileSync(0,"utf8"));
 const found=marketplaces.find(m=>m.name===process.argv[1]);
 console.log(!found?"new":found.marketplaceSource?.sourceType==="local"&&
    fs.existsSync(found.root)&&fs.realpathSync(found.root)===process.argv[2]?"same":"conflict");
' "$market" "$root")"
[[ "$state" != conflict ]] || fail "A different local-thread-notes source is already registered. Keep that install or see the source-switch instructions in README.md."
printf 'Environment OK. Source: %s\n' "$root"
[[ "${1:-}" != --check ]] || exit 0
if [[ "$state" == new ]]; then
  codex plugin marketplace add "$root"
fi
codex plugin add "$plugin"
codex plugin list --marketplace "$market" --json | node -e '
 const fs=require("node:fs");
 const expected=JSON.parse(fs.readFileSync(process.argv[1])).version;
 const entry=JSON.parse(fs.readFileSync(0,"utf8")).installed.find(x=>x.pluginId===process.argv[2]);
 if(!entry?.installed||!entry.enabled||entry.version!==expected){
   console.error("Cannot verify the installed version or enabled state. Check Plugins in ChatGPT.");
   process.exit(1);
 }
 console.log("Session Note "+expected+" installed and enabled. Reopen the right sidebar in a local Codex chat.");
' "$root/plugins/thread-notes/plugin.json" "$plugin"
