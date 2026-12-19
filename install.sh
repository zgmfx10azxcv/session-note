#!/bin/bash
# GitHub Raw entry point. Invoke only after Bash has read the full function.
install_session_note() (
  set -euo pipefail
  if [[ "$(uname -s)" != Darwin ]]; then
    echo 'Session Note requires macOS.' >&2
    exit 1
  fi

  case "${1:-}" in
    private)
      # Let curl read the token directly from the terminal. Do not forward
      # credentials to the archive host when GitHub redirects the request.
      echo 'Session Note: Enter the same GitHub token again to download the private archive.' >&2
      archive='https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/main'
      set -- -u github
      ;;
    '')
      archive='https://github.com/zgmfx10azxcv/session-note/archive/refs/heads/main.tar.gz'
      set --
      ;;
    *) echo 'Usage: bash install.sh [private]' >&2; exit 2 ;;
  esac

  work="$(mktemp -d)"
  trap 'rm -rf -- "$work"' EXIT
  curl -qfsSL --proto '=https' "$@" "$archive" -o "$work/main.tar.gz"
  mkdir "$work/source"
  tar -xzf "$work/main.tar.gz" -C "$work/source" --strip-components 1
  /bin/bash "$work/source/scripts/install.sh" --managed </dev/null
)

install_session_note "$@"
