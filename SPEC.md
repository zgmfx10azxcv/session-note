# Session Note 0.7.1

## Installation

On macOS both READMEs use Bash or Zsh command substitution in a subshell to buffer the stable GitHub Raw installer. Only a successful curl invocation passes the script to Bash through a here-string, even if a failed download produced the complete script. The script and tagged archive are downloaded over HTTPS without credentials. The bootstrap pins the release tag and verifies the installer files, launcher and runtime manifest against embedded SHA-256 checksums before executing the managed installer. Trust in GitHub and the stable branch remains necessary.

Windows PowerShell downloads the stable script before executing it. The Windows installer fetches individual files from the pinned tag over HTTPS. It verifies each SHA-256 digest, substituting the native MCP manifest, launcher and runtime manifest from `scripts/windows`. It checks the installation directory owner and rejects reparse points. The native launcher resolves the OpenAI.Codex package on every start and checks the notes directory. A Windows CLI listing without source metadata can identify only the exact managed path. The launcher uses the bundled tools without WSL.

Windows runs a disposable local script with the same Windows PowerShell executable as the launcher (SN-03) and uses .NET SHA-256. Managed installs test the MCP initialization response with temporary notes, then check installed hashes and repeat the handshake in the CLI cache before commit (SN-04). No chat or model is used for startup checks. A rollback re-registers the previous runtime and restores a previously disabled plugin through Codex configuration, changing only its enabled flag. Restoration failures retain the journal for retry.

A separate SQLite file holds an OS lock during installation. No notes or credentials enter it. A journal in `.install-lock` records the previous and expected runtime hashes before activation. If an update stops between the two directory moves, the next run restores the verified local backup before asking the CLI to load its manifest. A marked installation with valid identity and version can be repaired even if runtime files are missing. The recovery journal captures the surviving files and skips activation of incomplete backups. Identity conflicts and unexpected links in runtime paths stop installation. Incomplete or ambiguous backups are retained for review. Older empty locks have a 15-minute grace period. The lock and temporary files live under Session Note, separate from ThreadNotes.

The managed installer requires the native ChatGPT desktop package with its own Codex CLI and Node.js 24+ with SQLite. It verifies the build and stages only the runtime files in `~/Library/Application Support/Session Note` or `%LOCALAPPDATA%\Session Note`. A per-directory lock prevents concurrent updates. The local marketplace always points to its persistent marketplace subdirectory. Check the installed version and enabled state before cleanup. Preserve a previous folder with different files or extra entries as `backup-*` outside the active marketplace. Only discard an identical copy with no extras. On failure, attempt local recovery, including when switching from this repository's previous Git source. A development checkout or unrelated source is left alone. The MCP launcher prefers bundled Node.js on each start. Only the server writes to stdout during MCP sessions.

The journal distinguishes committed updates from pending activation. If archiving stops after commit, retry moves the marked previous directory to a visible backup without reverting the active version. This also covers older journals containing only the work directory name and a marked previous folder. A conflict preserves both copies and prints the retained path. The installer never unregisters a missing local folder (SN-01) or replaces unrecognized manifests (SN-02) automatically.

## Sidebar

The sole entry point is the thread panel. The server exposes no global view or cross-chat search. The plugin display name is Session Note. Each UI catalogue provides appName for the new tab tool title, fallback heading and document title. Discovery reads only the saved interface preference using a read-only connection. It can run without an existing database. Auto uses host locale metadata when available and otherwise checks the app and system AppleLanguages settings on macOS before falling back to the runtime locale. The panel passes a supported language code during refresh and when saving its UI language. The server announces title changes via notifications/tools/list_changed. Changing only the summary language leaves the label unchanged.

Session Note is a multilingual, on-demand panel for local Codex conversations in ChatGPT for macOS or Windows. Opening the panel, editing notes, and switching chats never add a message to the chat or place text in the composer.

The checkbox before the panel heading aligns with the leading edge of the field icons. The first row shows the checkbox and the bold bracketed chat name. When no name is available, the localized app name is the heading. The second row aligns the status dot under the checkbox and the status text under the heading. The save time stays visible beside the saved status. Refresh, history and language icons sit at the right end of this row. The header has a 6px bottom margin and Working Notes has 14px top padding. At heights up to 550px, these decrease to 5px and 12px. Both the summary button and model selector are 42 CSS pixels tall. The editor shows **Session Goal** followed by **Working Notes**. A horizontal divider separates the editor from the action row. **Summarize** takes the wider left side. The native model selector on the right displays the full catalog name on a single line. Narrow windows reduce padding, icon widths, and type size before shortening any text. The selector retains the full model name in its menu and tooltip.

The status dot uses opaque `#0081FB` in both themes. During writes it uses the muted blue-gray hint color. Errors retain the warm warning color. The light theme mixes 73% of the base blue with black for controls, the dark theme mixes 38% with white. Goal fills use 8.5% and 23% blue respectively against the panel background.

## Languages

The globe opens two independent selectors, both defaulting to auto. The client resolves the UI locale at startup and on host context changes. Ten complete dictionaries are bundled at build time. No external translation service is involved. Dates use the resolved locale. The header and history use local 24-hour time (00:00–23:59). The heading wraps a nonempty chat name in literal square brackets. Only the inner text truncates. The tooltip contains the complete bracketed name. The stored name is unchanged. On very narrow German layouts the model picker moves below the summary button.

The panel-only set_note_language tool validates its chat binding and one allowed language code per call. The language_preferences table is created only when a user changes a setting. It holds two preferences shared by all local chats, separate from revisions. The panel reloads them on open and refresh. The assistant receives only summaryLanguage along with the current note. Preview requests carry the selected summary language and resolve to fixed instructions on the server. Auto uses the primary language of the user’s own messages, prioritizing recent messages when mixed.

## Local notes

The stdio MCP server binds a note to the current chat ID supplied by the host. Tool arguments cannot select another chat. The SQLite store lives outside the versioned plugin directory. It retains up to 80 revisions and uses a revision token to detect stale writes.

- The thread entry point `open_thread_notes` loads the current note. The panel reads current and older versions with `load_note_panel` and edits fields with `save_note_panel`.
- The panel-only tool `set_note_checked` requires the chat binding and a boolean. The `checked_notes` table contains the scopes of checked chats. The launcher and refresh responses include the current checkbox state even when the text is unchanged. Toggling the checkbox leaves revisions, timestamps and assistant tools unchanged. Restoring a revision preserves the checkbox.
- The assistant reads with `read_thread_note` and updates only the intended fields with `update_thread_note`. Neither tool exposes retired fields.
- User text stays in its original language. Opening the editor never triggers a translation or a summary.

## Panel lifecycle

The desktop build threshold is 26.928.20710. The panel queues early launcher data until initialization completes. A rejected desktop version stays locked even if a tool result arrives later.

After the initial read, panel loads and saves include the current binding. The server checks it before returning note content. A mismatch clears the editor, history, conflict text and preview and requires reopening the panel. The revision token remains mandatory on writes. Legacy requests without the optional binding still use the host chat and token.

Overlapping edits are resolved one field at a time. Changes to other fields survive either choice. The normal teardown request waits for queued writes and reports an error for unresolved changes. A forced process exit cannot guarantee delivery. History navigation disables restore during a read. Leaving the history view invalidates outstanding reads.

## Summaries

When the initial automatic model lookup returns `history` or `empty` for a chat with no note revisions, the editor remains available. The model picker and summary button wait for chat data. The visible panel retries at increasing intervals. Manual refreshes, failures after a successful lookup, and account or network errors retain their warnings.

The private panel tool `list_summary_models` reads the chat’s saved name and model with `thread/read` using `includeTurns: false`, checks the account type with `account/read`, and pages through visible OpenAI text models with `model/list`. The chat name is returned only in panel metadata after the host thread ID has been checked. It stays out of the note, history, summary prompt and tab label. Empty names do not fall back to transcript previews. Model names come from the account catalog. A new panel defaults to the current chat model if available.

The private tool `preview_thread_summary` requires the host chat ID, a matching panel binding, and the model selection. An empty selection string follows the current chat. A missing model field, an unknown model, and hidden models are rejected. The server checks availability again before generation.

The server reads recent turns and the opening of longer chats with `thread/turns/list`, then uses `thread/items/list` for user replies omitted from display summaries. It includes user text, answers to questions, and final assistant replies. It filters out tool calls, tool results, attachments, and progress updates. Long inputs are marked as partial.

The server starts an ephemeral, read-only session using the signed-in account. It disables environment access, plugins, and MCP tools. It checks the new session ID, model, sandbox, and MCP status before sending a turn to the temporary session. The original thread receives no turn. If the requested model fails, the plugin reports the failure without silently choosing a replacement.

A structured response supplies a goal and progress summary in the selected language. The preview stays outside the editor until the user accepts it. Adding a summary preserves the existing goal and appends to existing progress. Canceling requests an interruption and discards late results. A request already sent may count toward usage limits.
