# Session Note [![macOS + Windows 11 v0.7.1](docs/images/version.svg)](CHANGELOG.md)

⭐️[繁體中文](README.zh-TW.md) · [Privacy](PRIVACY.md) · [Release notes](RELEASE.md) · [Security](SECURITY.md)

## Requirements

- Use the latest [ChatGPT desktop app](https://chatgpt.com/download/) with access to local Codex chats, plugins and the right sidebar. Only local chats are supported.
- **macOS** requires ChatGPT 26.928.20710 or later in `/Applications/ChatGPT.app`.
- **Windows 11 x64** requires the native desktop package (`OpenAI.Codex`) and permission to run local scripts in Windows PowerShell 5.1.
- Session Note uses the app’s bundled Node.js 24+ with SQLite and Codex CLI. **No separate WSL, Node.js, Codex CLI, Git or GitHub CLI installation is needed.**

## Install or update

Save your notes and close the panel before updating. Run the command with your regular user account.

### macOS Terminal

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

### Windows 11 · Windows PowerShell 5.1

```powershell
& ([scriptblock]::Create((Invoke-RestMethod -UseBasicParsing https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.ps1 -ErrorAction Stop)))
```

The installer checks that the plugin starts and responds. After `installed and enabled`, restart ChatGPT and open a local Codex chat.

- **macOS** — Select **+ → Session Note** in the right sidebar.
- **Windows 11** — Select **Show tabs** at the top right, then look for **Session Note** under more tools and shortcuts.

### Panel screenshots

These v0.7.1 panels were captured on each computer using a local test host and fictional chats. Both platforms support light and dark themes and all interface languages.

| macOS · Traditional Chinese | Windows 11 · English |
| :---: | :---: |
| <img src="docs/images/session-note.png" width="340" alt="Light macOS panel with a photo exhibition goal, working notes and the summary button"> | <img src="docs/images/windows.png" width="340" alt="Dark Windows 11 panel showing the photo exhibition work log and Summarize button"> |

<details>
<summary>Where to find Session Note in the macOS sidebar</summary>

<img src="docs/images/sidebar.png" width="300" alt="Select the Session Note tile (對話筆記) under Open in a new sidebar tab">

</details>

## What you can do

Keep a goal and a running work log beside each local Codex conversation. Switch chats to see that chat’s notes. Return to pick up where you left off.

1. **Pin Session Note.** Select **Show tabs** in the upper-right corner, then open the three-dot menu **(⋯)**. Find **Session Note** and pin it for quick access from the sidebar.
2. **Write a note.** Enter a **Session Goal** and **Working Notes**. Press ⌘S (Ctrl+S on Windows) or wait for the blue dot and **Saved**. The checkbox next to the chat name is saved separately.
3. **Summarize the conversation.** Select **Summarize** and review the draft. **Add to notes** fills an empty goal and appends to your work log. **Discard** leaves the note unchanged.
4. **Restore a revision.** Open **History** to compare up to 80 revisions per chat. Restoring a different revision saves it as a new one.

The title shows the chat name in square brackets. After renaming a chat, select **Refresh**.

Use the globe to set the interface and summary languages independently. Both default to Auto. Session Note supports English, Traditional Chinese, Simplified Chinese, Japanese, Korean, French, German, Spanish, Italian and Brazilian Portuguese.

## Privacy and AI usage

Session Note automatically creates a SQLite database on your computer the first time you open it in a saved local Codex chat. You don’t need to install or configure SQLite.

| System | Default database location |
| --- | --- |
| macOS | `~/Library/Application Support/ThreadNotes/notes.sqlite3` |
| Windows 11 | `%LOCALAPPDATA%\ThreadNotes\notes.sqlite3` |

**Updating or uninstalling the plugin preserves your local notes, revision history, checkbox states and language settings.** [Learn how to back up or delete your data](PRIVACY.md).

In chats where you use Session Note, the assistant can read the current note and record confirmed progress.

Summarizing sends a conversation excerpt to ChatGPT through your signed-in account and counts toward its limits. No separate API key is required.

## Uninstall

Save your notes and close the panel. Only run the last line for a dedicated source. Stop on any error.

### macOS

```sh
export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin:$PATH"
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

### Windows 11

```powershell
$cli = Join-Path (Get-AppxPackage OpenAI.Codex).InstallLocation 'app\resources\codex.exe'
& $cli plugin remove thread-notes@local-thread-notes
& $cli plugin marketplace remove local-thread-notes
```

After unregistering, you can remove the `marketplace` subfolder of the installation directory. Keep the notes directory.

| System | Installation directory | Notes directory |
| --- | --- | --- |
| macOS | `~/Library/Application Support/Session Note` | `~/Library/Application Support/ThreadNotes` |
| Windows 11 | `%LOCALAPPDATA%\Session Note` | `%LOCALAPPDATA%\ThreadNotes` |

## Troubleshooting

- **SN-03 · Local Windows scripts cannot run.** Check write access to your temporary folder and inspect `Get-ExecutionPolicy -List` in Windows PowerShell 5.1. Ask your administrator about any restrictions. The installer never changes script policy.
- **SN-04 · The plugin did not start.** Update and close ChatGPT, check local script permissions and retry. If you see `Recovery failed`, keep the printed path and recovery journal.
- **Download or verification failed.** The previous version stays in place. Check connectivity, disk space and permissions. If a checksum mismatch persists, stop and follow [Security](SECURITY.md).
- **Interrupted update or locked files.** Wait for other installers to finish, close ChatGPT and retry the same command for automatic recovery. If prompted to wait 15 minutes, retry after that interval. Changed files or extra entries are preserved under `backup-*` in the installation directory.
- **Missing card or models.** Check app updates, sign-in and workspace policy. Restart the app and select **Refresh**. If Windows blocks local scripts, contact your administrator. Manual notes work without model discovery.
- **Conflicts or changed chat.** Resolve one field at a time and wait for **Saved** before closing. Reopen the panel in the intended chat.

### Recover a missing or unrecognized installation

Only use these steps for the dedicated `local-thread-notes` source installed above. Leave other sources alone. For a development checkout, see [Contributing](CONTRIBUTING.md).

1. **SN-01** Missing registered folder. Run the [uninstall commands](#uninstall) for your system, skip folder cleanup and reinstall.
2. **SN-02** Unrecognized plugin or marketplace. After unregistering, rename `marketplace` in the installation directory to an unused name such as `marketplace-saved` and reinstall.
3. If removal fails, the recovery journal is unreadable or recovery remains blocked, stop. Keep the entire installation directory including hidden `.update-*/previous`, any printed backup path and your notes directory. Report the version and sanitized error via [Issues](https://github.com/zgmfx10azxcv/session-note/issues).

## Development and license

Use a Git checkout for development. See [architecture](SPEC.md), [build and release checks](CONTRIBUTING.md) and [third-party notices](plugins/thread-notes/THIRD-PARTY.txt).

Original project code and documentation are available under the [MIT License](LICENSE). Bundled dependencies retain their respective licenses. This project is independent of OpenAI.
