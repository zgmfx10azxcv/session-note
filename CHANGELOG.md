# Changes

## 0.6.18 · macOS beta

- Distinguish a missing registered folder (SN-01) from unreadable installation metadata (SN-02). Provide separate recovery steps in both languages.
- Finish archiving the previous folder after an interrupted commit, including 0.6.17 journals. Report the retained location if a backup name is already taken.
- Check public installation instructions, troubleshooting and release notes in CI. Preview the anonymous installation while the repository remains private.

## 0.6.17 · macOS beta

- Restore a verified local marketplace before the CLI loads it after an interrupted directory swap.
- Repair missing runtime files and retain changed or extra files in a separate local backup.
- Wait for curl to finish successfully before running the Raw installer, including late transfer errors.
- Test the private and anonymous commands by mode. Support a public-only README in both languages.

## 0.6.16 · macOS beta

- Install a tested version from the stable GitHub Raw URL. Check the pinned tag's installer and manifest before running downloaded code.
- Keep download failures visible in both public and private commands. Retry interrupted installs using an OS lock and a recovery journal.
- Refresh MCP Ext Apps to 2.1.0, Playwright to 1.66.0, checkout to 7.0.1 and setup-node to 7.2.0. Rebuild runtime files and notices.
- Document tested desktop versions, troubleshooting and release checks in English and Traditional Chinese.

## 0.6.15 · macOS beta

- Shorten the shared install and update command with a GitHub Raw script at the repository root.
- Use separate hidden curl prompts for the private script and archive downloads. No token is written to disk by the installer.
- Download the archive completely before extracting it. Reuse the existing managed installer and its recovery checks.

## 0.6.14 · macOS beta

- Install and update from main with one curl command. The private download prompts for a GitHub token.
- Use the tools bundled with ChatGPT for Mac. No separate Git, GitHub CLI, Node.js or Codex CLI installation is required.
- Verify the runtime files before switching to a persistent local marketplace. Preserve the previous version for recovery during the update and keep notes separate.

## 0.6.13 · macOS beta

- Use the same tagged command to install, update and verify Session Note.
- Detect the Codex CLI and SQLite-capable Node.js bundled with ChatGPT, with separate installations as fallbacks.
- Protect unrelated marketplace registrations and try to restore the previous Git tag if an update fails.

## 0.6.12 · macOS beta

- Align the checkbox, title, status and action icons with the editor columns.
- Reduce the gaps above Session Goal and Working Notes, including in short windows.

## 0.6.11 · macOS beta

- Use the bracketed chat name as the bold heading beside the checkbox. Keep the localized app name for unnamed chats.
- Move the status, save time and three action icons to the second row, including in narrow sidebars.

## 0.6.10 · macOS beta

- Install and update through the Codex CLI using the Git tag. Retire the ZIP installer and archive build.
- Keep the checkbox, heading, status and all three actions on the first row at every width. Reserve the second row for the chat name.
- Move the timestamp to the status tooltip when space is limited. Long labels retain their full text on hover.

## 0.6.9 · macOS beta

- Add a per-chat checkbox before the heading. Leave text and revision history unchanged when it is toggled.
- Increase the spacing around the status dot and let long status labels wrap.
- Retry the initial chat lookup quietly when a new conversation has no readable history yet.

## 0.6.8 · macOS beta

- Use an opaque #0081FB saved indicator and a matching blue palette for the sidebar and launcher. Maintain separate light and dark shades and keep warnings warm.

## 0.6.7 · macOS beta

- Preserve unrelated edits when resolving conflicts and wait for queued saves on normal panel teardown.
- Clear stale chat data on a binding change. Ignore late history replies and keep unsupported desktop builds locked.
- Show saved chat names in square brackets and keep both brackets visible on narrow screens.
- Mask more credential formats and Mac paths in summary inputs and previews.
- Add isolated panel regression tests, dependency checks and illustrated installation instructions.

## 0.6.6 · macOS beta

- Moved the save indicator and time next to the panel heading. The chat name now stays on the second line at every width.
- Switched the header and version history to local 24-hour time. Hover over the save time to see the date.

## 0.6.5 · macOS beta

- Aligned the sidebar heading and field icons. Matched the heights of the summary button and model menu.
- Packaged the prebuilt local plugin with bilingual instructions, a prerequisite check and a reversible install procedure.
- Preserved the plugin ID, SQLite location, existing notes and language preferences.

## 0.6.4

- Added the saved chat name to the heading. Updated the field labels to Session Goal and Working Notes in all ten languages.

## 0.6.3

- Localized the new-tab launcher before the panel opens.

## 0.6.2

- Updated Traditional Chinese terminology to 對話筆記.

## 0.6.1

- Renamed the plugin Session Note and retained a right sidebar per conversation. The experimental global library is excluded from this release.

## 0.6.0

- Added ten languages and independent interface and summary settings.
