#!/bin/bash
# Published via the stable branch. The build pins the tag and checksums.
install_session_note() (
  set -euo pipefail
  fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
  [[ "$(uname -s)" == Darwin ]] || fail 'Session Note requires macOS.'
  release=v0.7.0
  [[ "$#" -eq 0 ]] || fail 'Usage: bash install.sh'
  archive="https://github.com/zgmfx10azxcv/session-note/archive/refs/tags/$release.tar.gz"

  work="$(mktemp -d)" || fail 'Cannot create a temporary folder. Check permissions and free space.'
  trap 'rm -rf -- "$work"' EXIT
  curl -qfsSL --proto '=https' "$archive" -o "$work/release.tar.gz" ||
    fail "Could not download $release. Check the connection and repository access."
  mkdir "$work/source"
  tar -xzf "$work/release.tar.gz" -C "$work/source" --strip-components 1 ||
    fail 'Incomplete download. Run the same command again.'
  cd "$work/source"
  # Verify the installer, its launcher and runtime manifest before executing them.
  if ! /usr/bin/shasum -a 256 -c - >/dev/null <<'HASHES'
83f7cb21e3de41cddf5416c1cc39c7fc59d0410f3ae183e583ffa7b9b233acb0  package.json
bf9c8c4bab78544ac354fc5a4fc6b1830d1faa15554fe67fcb1bf576345af111  plugins/thread-notes/run.sh
4c0fb97c53240b2364cfbdb4721fa106222900c53b08c8f0ba659897af34a7be  scripts/runtime-sha256.json
881a506da7c434a0ad93d4531c1bcfed7edf7652a7bf450e90c6596a2405d88a  scripts/install.sh
c59f4d7ac888aa84aa039ed4a6fe4dc16863772bcd428f1cd74525f0385c796c  scripts/install.mjs
d9476b348c72e3ece3373b9e137c02654e60c8d1a876ead135a34f656b4f2d4c  scripts/managed.mjs
a6c032903393d256496bd3c4b22e3d968180048f0dfd286f23915cdd9d777b94  scripts/transaction.mjs
f08131de3f30ff1ebb64d36f5560d56312ba598568d8e1a3358bd6b0788b97e2  scripts/check.mjs
48e7004124013dffbaf540884a264399652f2316bdb75391ff8e6e9b8b6f29b7  scripts/runtime.mjs
HASHES
  then
    fail "Files do not match $release. Installation stopped. Check the release on GitHub."
  fi
  /bin/bash scripts/install.sh --managed </dev/null
)
install_session_note "$@"
