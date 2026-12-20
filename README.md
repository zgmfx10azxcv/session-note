# Session Note  [![v0.6.18](docs/images/version.svg)](CHANGELOG.md)

[繁體中文](README.zh-TW.md) · [Privacy](PRIVACY.md) · [Release notes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

## Install or update

Paste this line into Terminal on your Mac. Use the same line to update or repair. The script runs only after curl finishes successfully. Save your notes and close the panel before updating.

<!-- private-install -->
```sh
(s=$(curl -qfsSu github https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash -s private <<<"$s")
```

**The private beta prompts twice.** At both `Enter host password` prompts, paste the same [GitHub personal access token](https://github.com/settings/personal-access-tokens/new) and press Return. The first download fetches the installer from GitHub Raw. The second fetches the plugin. Input stays hidden.

Limit access to this repository with `Contents: Read-only`. Never enter your GitHub account password or put the token in the command.

<details>
<summary>Public installation and updates (not available during the private beta)</summary>

Once the repository is public, this command will work without a GitHub account or token. While private, it returns 404.

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

</details>
<!-- /private-install -->

Only run this if you trust the project. The [installer](install.sh) on `stable` downloads a tested release and verifies its files. When you see `installed and enabled`, open a local Codex chat and select **+ → Session Note** in the right sidebar. [Try it in one minute](#try-it-in-one-minute)

Updates preserve notes, history, checkboxes and language settings.

## About Session Note

**Keep a goal and a running work log beside each local Codex conversation in ChatGPT for Mac.** Return to the same chat to pick up where you left off.

**v0.6.18 · macOS beta** · Independent community plugin. The plugin runs a local Node.js process. It has no developer-operated backend.

<img src="docs/images/session-note.png" width="315" alt="Light panel with a workshop venue goal and notes about checking seating capacity"> <img src="docs/images/session-note-zh-TW.png" width="315" alt="Traditional Chinese panel in dark mode with the same example">

*Sample notes in a test window. ChatGPT supplies the surrounding tabs.*

## What you need

- Install [ChatGPT for Mac](https://chatgpt.com/download/) in `/Applications/ChatGPT.app` with access to local Codex chats, plugins and the right sidebar. Workspace policy can restrict these features.
- macOS supplies the shell and download tools. ChatGPT supplies Codex CLI and Node.js 24+ with SQLite. **No separate installation of Git, GitHub CLI, Node.js or Codex CLI is required.**
- Local verification used Apple silicon, macOS 27.3 and ChatGPT 26.1215.41732. Automated tests also cover Node.js 24 and 26 on macOS 15 and the latest GitHub macOS runner. Other desktop builds have not been individually verified.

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
| Interrupted update | Wait for any running installer to finish. Retry the same command to recover. For an interrupted 0.6.14 or 0.6.15 install, allow 15 minutes. If recovery remains blocked, preserve both Session Note and ThreadNotes under your Library/Application Support and report the version and sanitized error via [Issues](https://github.com/zgmfx10azxcv/session-note/issues). |
| Missing or damaged files | Retry the command. If the installer can verify the source and version, it replaces the runtime. For SN-01 or SN-02, see the recovery steps below. |
| Previous files saved | When files differ or the folder contains extras, the installer keeps the old folder under `~/Library/Application Support/Session Note/backup-*`. Check it for personal files before removing it. Store your own files outside `marketplace`. |
| Permission or integrity error | Check free space and write access to your Library. Use your regular account without sudo. If a checksum mismatch persists, stop and follow [Security](SECURITY.md). |
| Download failed | Check the connection and retry. If the problem persists, check the current command and repository access. |
| Missing card | Check the local chat and workspace policy. Restart the app. |
| Server cannot start | Check that ChatGPT is in /Applications and update it. |
| Missing title or models | The plugin looks for the engine inside `/Applications/ChatGPT.app` or at `/opt/homebrew/bin/codex`. Check sign-in, then refresh. Manual notes work when model discovery fails. |
| Edits conflict | Resolve one field at a time. Choosing the saved text keeps your edits to other fields. |
| Chat changed | Reopen the panel in the intended chat. A binding change clears the old view. |
| Unsaved changes | Keep the panel open, resolve conflicts or retry, and wait for Saved before quitting. A forced exit can interrupt a save. |
| Different source already registered | The installer leaves other sources alone. For a development checkout, follow [Contributing](CONTRIBUTING.md). |

### Recover a missing or unrecognized installation

Save your notes and close the panel. Use these steps only for the dedicated `local-thread-notes` source installed with the command above. If it belongs to a development checkout or you cannot confirm its origin, leave it in place and report the error. Keep `~/Library/Application Support/ThreadNotes` intact.

1. **SN-01 · Missing marketplace folder**. Run the three commands under [Uninstall](#uninstall) to remove the stale registration. Skip Finder cleanup. Run the install command again.
2. **SN-02 · Missing or invalid plugin.json or marketplace.json**. Run the same three commands. Once unregistered, open `~/Library/Application Support/Session Note` in Finder. Rename `marketplace` to an unused name such as `marketplace-saved`. Keep this copy and run the install command again.

If removal fails, stop and keep both folders. After an interrupted update, retry once and check the printed backup location. If you see `Keep the previous files in`, use **Go → Go to Folder** in Finder and paste that exact path. A hidden `.update-*/previous` folder may still hold your files.

## Development and license

Use a Git checkout for development. See [architecture](SPEC.md), [build and release checks](CONTRIBUTING.md), [security reporting](SECURITY.md) and [third-party notices](plugins/thread-notes/THIRD-PARTY.txt).

Original project code and documentation are available under the [MIT License](LICENSE). Bundled dependencies retain their respective licenses. This project is independent of OpenAI.
