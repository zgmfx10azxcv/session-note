# Session Note

[繁體中文](README.zh-TW.md) · [Privacy](PRIVACY.md) · [Release notes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

## Install or update

Paste this line into Terminal on your Mac. Use the same line for future updates. Save your notes and close the panel before updating.

```sh
(set -o pipefail; d=$(mktemp -d) || exit 1; trap 'rm -rf -- "$d"' EXIT; curl -qfsSLu github --proto '=https' https://api.github.com/repos/zgmfx10azxcv/session-note/tarball/main | tar xz -C "$d" --strip-components 1 && bash "$d/scripts/install.sh" --managed)
```

**Private beta** · At each `Enter host password` prompt, paste a [GitHub personal access token](https://github.com/settings/personal-access-tokens/new) and press Return. Limit access to this repository with `Contents: Read-only`. Input stays hidden. Never type your account password or put the token in the command.

This downloads and runs the [installer](scripts/install.sh) from `main`. Run it only if you trust this repository. When you see `installed and enabled`, open a local Codex chat and select **+ → Session Note** in the right sidebar. [Try it in one minute](#try-it-in-one-minute)

Updates preserve notes, history, checkboxes and language settings.

## About Session Note

**Keep a goal and a running work log beside each local Codex conversation in ChatGPT for Mac.** Return to the same chat to pick up where you left off.

**v0.6.14 · macOS beta** · Independent community plugin. The plugin runs a local Node.js process. It has no developer-operated backend.

<img src="docs/images/session-note.png" width="315" alt="Light panel with a workshop venue goal and notes about checking seating capacity"> <img src="docs/images/session-note-zh-TW.png" width="315" alt="Traditional Chinese panel in dark mode with the same example">

*Sample notes in a test window. ChatGPT supplies the surrounding tabs.*

## What you need

- macOS with [ChatGPT for Mac](https://chatgpt.com/download/) **26.928.20710 or later** and access to local Codex chats, plugins and the right sidebar. Workspace policy may restrict local tools.
- Use the curl, tar and Bash included with macOS. **No separate Git, GitHub CLI, Node.js or Codex CLI installation is required.** Private downloads require a GitHub account with read access to this repository.
- Keep ChatGPT in `/Applications/ChatGPT.app`. The installer uses its bundled Codex CLI and Node.js 24+ with SQLite. Update ChatGPT if either is missing.

This beta targets local chats on Mac. Windows, mobile, web and cloud-only chats are outside the supported setup. Prebuilt files are included. No npm install or API key is needed to use the plugin. AI summaries require a signed-in ChatGPT account, an available model and internet access.

## Try it in one minute

1. Open a saved local Codex chat. In the right sidebar, select **+ → Session Note**. Restart ChatGPT when convenient if the card is missing.
2. Type a **Session Goal** and **Working Notes**. Press ⌘S or wait for **Saved**.
3. Open another chat to see its own note. Return to the first chat to check your work. **History** keeps up to 80 revisions. Restoring adds a new revision.

The checkbox to the left of the heading is saved separately for each chat. Checking it leaves the note text and version history unchanged. When a new chat has no readable history yet, the editor stays available while the panel retries in the background.

The first row shows the checkbox and the chat name in bold square brackets, such as `[Workshop venue planning]`. An unnamed chat shows **Session Note**. The second row shows the save status and time on the left, with refresh, history and language controls on the right. The header and version history use local 24-hour time. Hover over the save time to see the date. Select **Refresh** after renaming it. The globe lets you set the interface and summary languages independently. Both start on Auto. English, Traditional Chinese, Simplified Chinese, Japanese, Korean, French, German, Spanish, Italian and Brazilian Portuguese are built in.

**Summarize** sends a conversation excerpt to ChatGPT and uses your account limits. Check the draft. **Add to notes** fills a blank goal and appends to Working Notes. **Discard** leaves the note untouched. In a chat already using notes, the assistant can also read and record confirmed progress using the note tools. [See the data flow and deletion instructions](PRIVACY.md).

### Example workflow

1. Set the goal to “Choose a venue for the workshop”. Add “Check the seating capacity” to Working Notes and wait for **Saved**.
2. Select **Summarize** to preview a draft. Choose **Discard** to leave the editor unchanged, or **Add to notes** to append it. The example uses a simulated Demo model.
3. Open **History** to compare a previous revision. **Back to notes** leaves the current note intact. **Restore** saves the selected text as a new revision if it differs.

<img src="docs/images/preview.png" width="315" alt="Summary preview with Discard and Add to notes controls">

## Uninstall

Save your notes and close the panel. The last command unregisters the dedicated source. Skip it if you need it for other plugins.

```sh
export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin:$PATH"
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

After unregistering, you can remove `~/Library/Application Support/Session Note/marketplace` in Finder. Keep your notes in `~/Library/Application Support/ThreadNotes`.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Download failed | For 401, 403 or 404, check repository access, token expiry and permission to read repository contents. |
| Missing card | Check the local chat and workspace policy. Restart the app. |
| Server cannot start | Check that ChatGPT is in /Applications and update it. |
| Missing title or models | The plugin looks for the engine inside `/Applications/ChatGPT.app` or at `/opt/homebrew/bin/codex`. Check sign-in, then refresh. Manual notes work when model discovery fails. |
| Edits conflict | Resolve one field at a time. Choosing the saved text keeps your edits to other fields. |
| Chat changed | Reopen the panel in the intended chat. A binding change clears the old view. |
| Unsaved changes | Keep the panel open, resolve conflicts or retry, and wait for Saved before quitting. A forced exit can interrupt a save. |
| Different source already registered | The installer leaves other sources alone. For a development checkout, follow [Contributing](CONTRIBUTING.md). |

## Development and license

Use a Git checkout for development. See [architecture](SPEC.md), [build and release checks](CONTRIBUTING.md), [security reporting](SECURITY.md) and [third-party notices](plugins/thread-notes/THIRD-PARTY.txt).

Original project code and documentation are available under the [MIT License](LICENSE). Bundled dependencies retain their respective licenses. This project is independent of OpenAI.
