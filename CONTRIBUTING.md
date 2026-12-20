# Contributing

On macOS, use a Git checkout with Node.js 24+, npm and Python 3.9+ for the repository checks.

## Build and test

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run check
python3 scripts/verify.py
npm test
```

The tests run against the bundled server with temporary SQLite directories. Model and conversation fixtures do not consume ChatGPT usage. The native desktop application is needed for manual checks. Run `git diff --exit-code -- install.sh install.ps1 plugins/thread-notes scripts/runtime-sha256.json scripts/windows` after rebuilding an unchanged checkout to check for build drift.

## Panel regression tests

Run these checks from the source tree after building. They exercise the bundled HTML and local MCP server using temporary SQLite files, simulated host messages and a fictional model. Outgoing browser requests are blocked. No ChatGPT login is required.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r tests/requirements.txt
python -m playwright install --only-shell chromium
python tests/panel.py
npm audit --audit-level=high --package-lock-only
```

To use an existing headless shell, set `PANEL_BROWSER` to its executable path and skip the browser install.

## Windows 11 local tests

Use the native ChatGPT desktop app with local plugins. Use a disposable checkout with LF line endings. Run the following in a separate process. The harness reads both README commands, substitutes local files for network downloads and uses an isolated Codex profile. It tests both registration and removal with the bundled CLI, a simulated older Windows version, failed downloads, repair, the installed MCP launcher and Node tests.

```powershell
powershell.exe -NoProfile -NonInteractive -File .\tests\windows.ps1
```

With Python and the Playwright headless shell available, run `py -X utf8 -B tests/panel.py` to exercise the same panel on Windows. Set `PANEL_NODE` to the absolute path of the bundled Node executable. Use a disposable profile to verify SN-03 in a restricted PowerShell process. Do not change machine policy.

## Before sending a pull request

1. Keep changes focused. Edit files in `src/` and rebuild the tracked `panel.html`, `server.cjs` and `THIRD-PARTY.txt` together. Check for new upstream notices.
2. Preserve chat isolation and stale-write checks. Use fictional notes for every screenshot and regression case. Report sensitive issues through [SECURITY.md](SECURITY.md).
3. For a localization change, update `src/locales/` and confirm key parity. Check a narrow panel in light and dark themes.
4. For a UI or MCP change, open two local test chats and confirm that edits, history and restores remain separate. Verify the launcher title and both language preferences after restarting. Use only synthetic chats if testing a real summary.
5. Include test results and note any limitations. Contributions must be suitable for distribution under the project's MIT license.

## Prepare a version locally

Update the version in the plugin manifest, package manifest, lockfile root, desktop client initialization, documentation and release notes. Preserve the original marketplace and plugin identifiers. Review [SPEC.md](SPEC.md) before changing storage or permissions.

Run `python3 scripts/verify.py` after staging new or removed files. It checks tracked paths, manifest versions, documentation links and the shared install/update command in both READMEs. Test a fresh install and an upgrade from the previous tag in isolated Codex profiles. Confirm that the installed version matches the tag and that fictional notes survive the upgrade.

For local development only, run `bash scripts/install.sh --check` from a persistent checkout. Run `bash scripts/install.sh` to register or refresh that checkout in a development profile after rebuilding. The curl command runs `--managed` using the bundled tools. Keep the two profiles separate. The build regenerates `scripts/runtime-sha256.json`. Commit it with the plugin files.

## Promote a tested version

1. Check the shared command in both READMEs and the version badge. Rebuild the root installer to pin the new tag and checksums. Test download failures, interrupted updates, missing files and upgrades with fictional data. Confirm that backups preserve extra files. Run `python3 scripts/verify.py --public` to verify the release files.
2. Run local tests on both macOS and Windows 11 before pushing. Keep GitHub Actions disabled.
3. Check repository visibility and review the changes. Push main, stable and a new annotated version tag atomically. Never move an existing version tag. Verify both branch heads, the peeled tag and both installer files.
4. Follow the [release checklist](PUBLISHING.md) before a separately authorized public release.
