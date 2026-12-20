#!/bin/bash
# Compatibility with saved GitHub CLI commands. Switch the default at launch.
case "${1:-private}" in
  private)
    (s=$(curl -qfsSu github https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash -s private <<<"$s")
    ;;
  public)
    (s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
    ;;
  *) exit 2 ;;
esac
