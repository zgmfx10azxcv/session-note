# Session Note v0.6.7 · macOS beta

Keep a goal and a work log beside each local Codex chat in ChatGPT for Mac. Notes autosave on your Mac, with up to 80 revisions per chat. The optional summary preview uses your ChatGPT account and sends a chat excerpt to ChatGPT.

v0.6.7 keeps unrelated edits during conflict resolution and waits for queued saves on normal panel close. Switching chats clears stale content. Late history results no longer reopen a closed view. The panel shows `[Chat name]` below the heading, checks the desktop build before editing, and filters additional credentials and local paths in AI summaries.

**Choose a download**

- `session-note-0.6.7-macos.zip` includes the ready-to-run local plugin, marketplace registration files and installer. Requires macOS, ChatGPT for Mac 26.928.20710+ with local Codex chats, Codex CLI and Node.js 24+.
- `session-note-0.6.7-source.zip` also contains source code, the dependency lockfile, tests and build scripts.
- `SHA256SUMS` covers these two assets. GitHub’s automatically generated source archives have different checksums.

Unzip into a permanent folder. From the extracted folder, run `bash scripts/install.sh --check`, followed by `bash scripts/install.sh`. A Git install can use the tag `v0.6.7`. The README covers both options.

**Compatibility** · Local Mac sessions only. Existing installations keep the same IDs and note storage. Choose one installation source. The plugin does not sync between devices. Model availability depends on your account and desktop app version.

## 對話筆記 v0.6.7 · macOS 測試版

在本機 Codex 對話右側記錄目標和工作進度。每段對話最多保留 80 個版本。介面及摘要語言可分開設定，共支援 10 種語言。AI 整理會傳送對話節錄給 ChatGPT，並使用你的帳號額度。

v0.6.7 支援逐欄處理衝突，正常關閉面板時會等待最後一筆修改存妥。偵測到對話切換會清除舊畫面，離開歷史後不再被延遲回覆帶回舊版。對話名稱顯示為 `[對話名稱]`。AI 整理加強遮蔽常見憑證與本機路徑。需使用 ChatGPT Mac 桌面版 26.928.20710 以上版本、Node.js 24 以上及支援外掛的 Codex CLI。

一般使用者請下載 `session-note-0.6.7-macos.zip` 及 `SHA256SUMS`，開發者可下載 `session-note-0.6.7-source.zip`。請依壓縮檔中的 `README.zh-TW.md` 操作。舊版使用者可保留筆記資料庫，避免重複註冊不同來源。
