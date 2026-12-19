#!/bin/bash
# Compatibility for a previously saved "gh repo read-file ... | bash" command.
(set -o pipefail; d=$(mktemp -d) || exit 1; trap 'rm -rf -- "$d"' EXIT; curl -qfsSLu github --proto '=https' https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/main | tar xz -C "$d" --strip-components 1 && bash "$d/scripts/install.sh" --managed)
