# Contributing

Use a full Git checkout or the source archive. The smaller macOS archive contains the compiled runtime and user documentation. Building requires Node.js 24+, npm and the locked dependencies. Packaging also uses Python 3.9+ with its standard library.

## Build and test

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm run check
npm test
```

The tests run against the bundled server with temporary SQLite directories. Model and conversation fixtures do not consume ChatGPT usage. The native desktop application is needed for manual checks. Run `git diff --exit-code -- plugins/thread-notes` after rebuilding an unchanged checkout to check for build drift.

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

After the checks pass, run `npm run release` in a clean Git checkout. The packager exports committed files from HEAD into two archives under `dist/` and writes SHA-256 digests. The installer archive includes the hidden marketplace folder. Inspect both archives and test the installer from a fresh extraction on a separate macOS profile. A checksum detects changes to a file relative to the checksum list. It does not authenticate the publisher.

This project has no automatic publishing job. The verification workflow runs only on pushes, pull requests and manual dispatch. Before a public release, confirm repository ownership, enable private vulnerability reporting, review dependency notices and verify the tagged Git installation. The release body is in [RELEASE.md](RELEASE.md).
