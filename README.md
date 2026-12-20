# Session Note [![macOS v0.6.19](docs/images/version.svg)](CHANGELOG.md)

[繁體中文](README.zh-TW.md) · [Privacy](PRIVACY.md) · [Release notes](RELEASE.md) · [Security](SECURITY.md)

## Install or update

Paste this line into Terminal on your Mac. Use the same command to install, update or repair Session Note. Before updating, save your notes and close the panel.

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

No GitHub account is required. The command downloads and runs the [installer](install.sh) from `stable`. Review the script before running it. It checks the release files before installation. Updates preserve notes, history, checkboxes and language settings.

When you see `installed and enabled`, open a local Codex chat in ChatGPT for Mac. Select **+ → Session Note** in the right sidebar.

| Open Session Note in the sidebar | Session Note with an example note |
| :---: | :---: |
| <img src="docs/images/sidebar.png" width="300" alt="The Session Note tile (對話筆記) at the top left of the sidebar’s Open section"> | <img src="docs/images/session-note.png" width="300" alt="The open panel in Traditional Chinese, with a saved goal, working notes and the Summarize button"> |

## What you can do

Keep a goal and a running work log beside each local Codex conversation. Switch chats to see that chat’s notes. Return to pick up where you left off.

1. **Write a note.** Enter a **Session Goal** and **Working Notes**. Press ⌘S or wait for the blue dot and **Saved**. The checkbox next to the chat name is saved separately.
2. **Summarize the conversation.** Select **Summarize** and review the draft. **Add to notes** fills an empty goal and appends to your work log. **Discard** leaves the note unchanged.
3. **Restore a revision.** Open **History** to compare up to 80 revisions per chat. Restoring a different revision saves it as a new one.

The title shows the chat name in square brackets. After renaming a chat, select **Refresh**. Hover over the save time to see the date. Times use the local 24-hour clock.

Use the globe to set the interface and summary languages independently. Both default to Auto. Session Note supports English, Traditional Chinese, Simplified Chinese, Japanese, Korean, French, German, Spanish, Italian and Brazilian Portuguese.

## Requirements

- Install [ChatGPT for Mac](https://chatgpt.com/download/) in `/Applications/ChatGPT.app`. It must support local Codex chats, plugins and the right sidebar. Workspace policies may restrict access.
- ChatGPT supplies the Codex CLI and Node.js 24+ with SQLite. **No separate installation of Git, GitHub CLI, Node.js or Codex CLI is required.**
- This plugin supports local chats on macOS. Windows, mobile, web and cloud-only chats are unsupported.

## Privacy and AI usage

Notes are stored on your Mac. Session Note runs a local Node.js process and has no developer-operated backend. In chats where you use notes, the assistant can read the current note and record confirmed progress.

Summarizing sends a conversation excerpt to ChatGPT and counts toward your account limits. It requires internet access, sign-in and an available model. No separate API key is required. [Read about storage, backup and deletion](PRIVACY.md).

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
| Interrupted update | Wait for any running installer to finish. Retry the same command to recover. If the installer asks you to wait 15 minutes, retry after that interval. If recovery remains blocked, preserve both Session Note and ThreadNotes under your Library/Application Support and report the version and sanitized error via [Issues](https://github.com/zgmfx10azxcv/session-note/issues). |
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
