#!/bin/bash
# Optional entry point for Macs where Git and GitHub CLI use different accounts.
set -euo pipefail
tag=v0.6.13
repo=https://github.com/zgmfx10azxcv/session-note.git
git --version >/dev/null || { echo 'Install Git first.' >&2; exit 1; }
login=$(gh api user --jq .login)
[[ -n "$login" ]] || { echo 'Check gh auth status.' >&2; exit 1; }
# Only the current process and its children use this credential helper.
export GIT_CONFIG_COUNT=3
export GIT_CONFIG_KEY_0=credential.https://github.com.username GIT_CONFIG_VALUE_0="$login"
export GIT_CONFIG_KEY_1=credential.https://github.com.helper GIT_CONFIG_VALUE_1=''
export GIT_CONFIG_KEY_2=credential.https://github.com.helper GIT_CONFIG_VALUE_2='!gh auth git-credential'
export GIT_TERMINAL_PROMPT=0
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
git -c advice.detachedHead=false clone -q --depth 1 -b "$tag" "$repo" "$tmp"
bash "$tmp/scripts/install.sh" --github
