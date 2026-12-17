# Session Note

**Keep a goal and a running work log beside each local Codex conversation in ChatGPT for Mac.** Return to the same chat to pick up where you left off.

[繁體中文](README.zh-TW.md) · [Privacy](PRIVACY.md) · [Release notes](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

**v0.6.6 · macOS beta** · Independent community plugin. The plugin runs a local Node.js process. It has no developer-operated backend.

<img src="docs/images/session-note.png" width="315" alt="Light panel with a workshop venue goal and notes about checking seating capacity"> <img src="docs/images/session-note-zh-TW.png" width="315" alt="Traditional Chinese panel in dark mode with the same example">

*Sample notes in a test window. ChatGPT supplies the surrounding tabs.*

## What you need

- macOS with [ChatGPT for Mac](https://chatgpt.com/download/) and access to local Codex chats, plugins and the right sidebar. Workspace policy may restrict local tools.
- [Node.js 24 or later](https://nodejs.org/en/download) with SQLite. The desktop app must be able to run `node`.
- [Codex CLI](https://learn.chatgpt.com/docs/cli/reference) with `codex plugin` support. For GitHub installs, also install Git.

This beta targets local chats on Mac. Windows, mobile, web and cloud-only chats are outside the supported setup. Prebuilt files are included. No npm install or API key is needed to use the plugin. AI summaries require a signed-in ChatGPT account, an available model and internet access.

## Install

**Choose one method.** Both use the existing IDs `thread-notes` and `local-thread-notes`. Review the code before installing a local plugin. It runs under your macOS account.

### From the release ZIP

1. Download `session-note-0.6.6-macos.zip` and `SHA256SUMS` from the same v0.6.6 release. In their folder, verify the download with the command below. Continue only if the result is OK.

   ```sh
   grep '  session-note-0.6.6-macos.zip$' SHA256SUMS | shasum -a 256 -c -
   ```

2. Unzip it. Move the **entire** extracted folder somewhere permanent, such as `~/Applications/session-note`. Keep its hidden `.agents` folder. Open Terminal in the folder containing this README.
3. Check the environment, then install.

   ```sh
   bash scripts/install.sh --check
   bash scripts/install.sh
   ```

The check inspects prerequisites and marketplace registration. Installation registers the folder and enables this plugin. It does not install dependencies or need administrator privileges.

### From GitHub

Once the v0.6.6 tag is available, install that exact version using the [Git marketplace commands](https://developers.openai.com/plugins/build/plugins).

```sh
codex plugin marketplace add zgmfx10azxcv/session-note --ref v0.6.6
codex plugin add thread-notes@local-thread-notes
codex plugin list --marketplace local-thread-notes --json
```

## Try it in one minute

1. Open a saved local Codex chat. In the right sidebar, select **+ → Session Note**. Restart ChatGPT when convenient if the card is missing.
2. Type a **Session Goal** and **Working Notes**. Press ⌘S or wait for **Saved**.
3. Open another chat to see its own note. Return to the first chat to check your work. **History** keeps up to 80 revisions. Restoring adds a new revision.

The save indicator and time appear next to the panel heading. The chat name stays on the next line. The header and version history use local 24-hour time. Hover over the save time to see the date. Select **Refresh** after renaming it. The globe lets you set the interface and summary languages independently. Both start on Auto. English, Traditional Chinese, Simplified Chinese, Japanese, Korean, French, German, Spanish, Italian and Brazilian Portuguese are built in.

**Summarize** sends a conversation excerpt to ChatGPT and uses your account limits. Check the draft. **Add to notes** fills a blank goal and appends to Working Notes. **Discard** leaves the note untouched. In a chat already using notes, the assistant can also read and record confirmed progress using the note tools. [See the data flow and deletion instructions](PRIVACY.md).

## Update or uninstall

- **Local folder** — Quit ChatGPT after saving. Replace the package at the same path with a verified release, including hidden files. Run `bash scripts/install.sh` again.
- **Pinned Git tag** — To select another tag, follow the source-switch steps below and register the new tag.
- **Switch sources** — Check `codex plugin marketplace list --json` first. If the existing source belongs only to Session Note, run the removal commands below before using another install method. If shared, contact its maintainer.
- **Remove** — Save your notes and close the panel. The second command unregisters the dedicated source. Skip it if you need it for other plugins.

```sh
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

Uninstalling leaves your notes on disk. Removing the source folder alone does not uninstall the plugin.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Missing card | Check the local chat, workspace policy and installed version with the list command above. Restart the app. |
| Server cannot start | Check `node -v` and `command -v node`. The desktop process must also find Node. For a local install, run the check script from the registered folder. |
| Missing title or models | The plugin looks for the engine inside `/Applications/ChatGPT.app` or at `/opt/homebrew/bin/codex`. Check sign-in, then refresh. Manual notes work when model discovery fails. |
| Edits conflict | Review the saved text before choosing which changes to keep. |
| Different source already registered | Keep your existing setup or follow the source-switch instructions. The installer refuses to overwrite another registration. |

## Development and license

Use the complete source archive or a Git checkout for development. See [architecture](SPEC.md), [build and release checks](CONTRIBUTING.md), [security reporting](SECURITY.md) and [third-party notices](plugins/thread-notes/THIRD-PARTY.txt).

Original project code and documentation are available under the [MIT License](LICENSE). Bundled dependencies retain their respective licenses. This project is independent of OpenAI.
