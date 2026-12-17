# Session Note v0.6.6 · macOS beta

Keep a goal and a work log beside each local Codex chat in ChatGPT for Mac. Notes autosave on your Mac, with up to 80 revisions per chat. The optional summary preview uses your ChatGPT account and sends a chat excerpt to ChatGPT.

In v0.6.6 the save indicator and time sit beside the heading. The chat name stays on the next line at every panel width. Save times and version history use a 24-hour clock.

**Choose a download**

- `session-note-0.6.6-macos.zip` includes the ready-to-run local plugin, marketplace registration files and installer. Requires macOS, ChatGPT for Mac with local Codex chats, Codex CLI and Node.js 24+.
- `session-note-0.6.6-source.zip` also contains source code, the dependency lockfile, tests and build scripts.
- `SHA256SUMS` covers these two assets. GitHub’s automatically generated source archives have different checksums.

Unzip into a permanent folder. From the extracted folder, run `bash scripts/install.sh --check`, followed by `bash scripts/install.sh`. A Git install can use the tag `v0.6.6`. The README covers both options.

**Compatibility** · Local Mac sessions only. Existing installations keep the same IDs and note storage. Choose one installation source. The plugin does not sync between devices. Model availability depends on your account and desktop app version.

## 對話筆記 v0.6.6 · macOS 測試版

在本機 Codex 對話右側記錄目標和工作進度。每段對話最多保留 80 個版本。介面及摘要語言可分開設定，共支援 10 種語言。AI 整理會傳送對話節錄給 ChatGPT，並使用你的帳號額度。

v0.6.6 將儲存狀態與時間移到「對話筆記」旁，對話名稱固定在下一行。儲存時間和歷史版本都改用 24 小時制。

一般使用者請下載 `session-note-0.6.6-macos.zip` 及 `SHA256SUMS`，開發者可下載 `session-note-0.6.6-source.zip`。請依壓縮檔中的 `README.zh-TW.md` 操作。舊版使用者可保留筆記資料庫，避免重複註冊不同來源。
