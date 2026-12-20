# Contributing

Use a Git checkout with Node.js 24+, npm and Python 3.9+ for the repository checks.

## Build and test

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run check
python3 scripts/verify.py
npm test
```

The tests run against the bundled server with temporary SQLite directories. Model and conversation fixtures do not consume ChatGPT usage. The native desktop application is needed for manual checks. Run `git diff --exit-code -- install.sh plugins/thread-notes scripts/runtime-sha256.json` after rebuilding an unchanged checkout to check for build drift.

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

To use an existing headless shell, set `PANEL_BROWSER` to its executable path and skip the browser install. CI checks both Node majors on macOS 15 and the latest macOS runner. Dependabot checks npm, Python test dependencies and GitHub Actions weekly once enabled on GitHub. Review proposed changes and rebuild before merging.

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

1. Check both README commands and the version badge. Rebuild the root installer to pin the new tag and checksums. Test private and public modes, late download failures, interrupted directory swaps, missing files and upgrades with fictional data. Check that extra files survive in a backup. The tests select commands by mode and use the compatibility wrapper for any mode omitted from the READMEs. While private, run `python3 scripts/verify.py --public --preview` to check the projected public instructions in memory. Before launch, run `python3 scripts/verify.py --public` against the actual files. Both checks include the full READMEs and RELEASE.md. Keep credentials out of logs, files and command arguments.
2. Push main and the annotated version tag together. Wait for all four macOS/Node jobs on each ref to pass on the exact same commit. Never move a published version tag.
3. Fast-forward `stable` to the verified commit. This is the only distribution branch. Check its four jobs, compare the Raw installer with the tested file and run a clean install and update from the documented command. Keep the previous version available until verification succeeds.
4. Check repository visibility, open dependency alerts, the release notes and third-party notices. See [release checklist](PUBLISHING.md) before changing visibility. The workflow verifies commits without publishing them.
