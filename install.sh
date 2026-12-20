#!/bin/bash
# Published via the stable branch. The build pins the tag and checksums.
install_session_note() (
  set -euo pipefail
  fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
  [[ "$(uname -s)" == Darwin ]] || fail 'Session Note requires macOS.'
  release=v0.7.1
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
1759c35010fe38dc0d66c5aacd72e7e01cfb757fd09775875bf1cb9d09a1d710  package.json
bf9c8c4bab78544ac354fc5a4fc6b1830d1faa15554fe67fcb1bf576345af111  plugins/thread-notes/run.sh
98cbe1916678cae5bf5aa85655f38d6d538837d1cae33bb6920e38c882f63798  scripts/runtime-sha256.json
881a506da7c434a0ad93d4531c1bcfed7edf7652a7bf450e90c6596a2405d88a  scripts/install.sh
30c0de2aff01dbb151a0265aa9e228d9511618234fcac2121d87d2599ab0c955  scripts/install.mjs
d2802d08082c1ae0feabf841af63475844fcbb4e9259fa9d89c69103badbe32f  scripts/disable.mjs
b647be63fab55ef55a09450f9b2b3ac618d0658efd123581c47f1139809b549e  scripts/managed.mjs
1ce5d3f38b5562a5c3439228a8b9bc7272caef7a68a39f446f788e63cdfc16f9  scripts/transaction.mjs
f08131de3f30ff1ebb64d36f5560d56312ba598568d8e1a3358bd6b0788b97e2  scripts/check.mjs
b0b78cf9817504e4b1e80fd97b18d6dbd87e699c3307b78c7b3dbe87a84cbc98  scripts/runtime.mjs
HASHES
  then
    fail "Files do not match $release. Installation stopped. Check the release on GitHub."
  fi
  /bin/bash scripts/install.sh --managed </dev/null
)
install_session_note "$@"
