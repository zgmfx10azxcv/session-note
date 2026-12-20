#!/bin/bash
# Published via the stable branch. The build pins the tag and checksums.
install_session_note() (
  set -euo pipefail
  fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
  [[ "$(uname -s)" == Darwin ]] || fail 'Session Note requires macOS.'
  release=v0.6.19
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
cb63e86a0c23e536be5c96d6cfc9645cc97adbb3603a18b8cd372d61bc498e66  package.json
bf9c8c4bab78544ac354fc5a4fc6b1830d1faa15554fe67fcb1bf576345af111  plugins/thread-notes/run.sh
f7fee56fa845a03bc98141103465ec21b3363e512dba9bb7c9bc2d4d08948c0c  scripts/runtime-sha256.json
881a506da7c434a0ad93d4531c1bcfed7edf7652a7bf450e90c6596a2405d88a  scripts/install.sh
2f58175fe952ce1481fee02d74c520f999b94b6a86367141c3a84dfd42e0ed08  scripts/install.mjs
9ab98894b6c3a3929c3fe1750eae0a599338aab40b72c863390df830d5546264  scripts/managed.mjs
9918c0d1867630c94419137ba3d7ff02e2132e6c65a70242afd16c332ac86672  scripts/transaction.mjs
1a36144f94a937de63b6b710b3dc455a2cf3aa9487c2f6a34f2d7adba627ee43  scripts/check.mjs
b788061fe9371d2fe55748739c79057985b47e892cb1adb19f64f2215536bd30  scripts/runtime.mjs
HASHES
  then
    fail "Files do not match $release. Installation stopped. Check the release on GitHub."
  fi
  /bin/bash scripts/install.sh --managed </dev/null
)
install_session_note "$@"
