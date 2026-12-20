#!/bin/bash
# Published via the tested stable branch. The build pins the tag and checksums.
install_session_note() (
  set -euo pipefail
  fail() { printf 'Session Note: %s\n' "$*" >&2; exit 1; }
  [[ "$(uname -s)" == Darwin ]] || fail 'This beta requires macOS.'
  release=v0.6.17
  case "${1:-}" in
    private)
      echo 'Session Note: Enter the same GitHub token again to download the private release.' >&2
      archive="https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/$release"
      set -- -u github
      ;;
    '')
      archive="https://github.com/zgmfx10azxcv/session-note/archive/refs/tags/$release.tar.gz"
      set --
      ;;
    *) fail 'Usage: bash install.sh [private]' ;;
  esac

  work="$(mktemp -d)" || fail 'Cannot create a temporary folder. Check permissions and free space.'
  trap 'rm -rf -- "$work"' EXIT
  curl -qfsSL --proto '=https' "$@" "$archive" -o "$work/release.tar.gz" ||
    fail "Could not download $release. Check the connection and repository access."
  mkdir "$work/source"
  tar -xzf "$work/release.tar.gz" -C "$work/source" --strip-components 1 ||
    fail 'Incomplete download. Run the same command again.'
  cd "$work/source"
  # Verify the installer, its launcher and runtime manifest before executing them.
  if ! /usr/bin/shasum -a 256 -c - >/dev/null <<'HASHES'
843b4e6c069347847373b710edbe5f35d98befba7c90a9745faf2112d94fe8e0  package.json
bf9c8c4bab78544ac354fc5a4fc6b1830d1faa15554fe67fcb1bf576345af111  plugins/thread-notes/run.sh
942009e98418a1a2edb6ee271a313d0ba2d2dac0956469155cbe19f1130ef956  scripts/runtime-sha256.json
174f86fe83acfc7995f2af2b23fbe1bc55a490afb494946191601272f248fe37  scripts/install.sh
6148cdd7af41cfa3b1924a48d1a6e099ce1fa2ebc2d0896ea598577428042704  scripts/install.mjs
919d8f595b650e927fbb17eccca27809757ebe9b23c1f0db55e84dd51f4d4e0d  scripts/managed.mjs
5421a05ec62d5e579e1c90527394c7bd7c2a630441f6a61dcb8f9fdff3b96d66  scripts/transaction.mjs
1a36144f94a937de63b6b710b3dc455a2cf3aa9487c2f6a34f2d7adba627ee43  scripts/check.mjs
b788061fe9371d2fe55748739c79057985b47e892cb1adb19f64f2215536bd30  scripts/runtime.mjs
HASHES
  then
    fail "Files do not match $release. Installation stopped. Check the release on GitHub."
  fi
  /bin/bash scripts/install.sh --managed </dev/null
)
install_session_note "$@"
