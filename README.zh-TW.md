# 對話筆記 Session Note

在 ChatGPT Mac 桌面版的本機 Codex 對話旁，記下這次想做的事、已完成的工作和下一步。每段對話有獨立筆記，回到原對話就能接著做。

[English](README.md) · [隱私與資料管理](PRIVACY.md) · [版本紀錄](CHANGELOG.md) · [回報安全問題](SECURITY.md)

**v0.6.7 · macOS 測試版**。這是社群開源外掛，會在你的 Mac 上執行 Node.js 程式，開發者沒有架設接收筆記的伺服器。

<img src="docs/images/session-note-zh-TW.png" width="315" alt="深色模式的對話目標和工作紀錄"> <img src="docs/images/languages.png" width="315" alt="介面使用繁體中文，摘要選擇日文">

圖片取自測試面板，使用虛構的工作坊範例。

## 系統需求

- macOS 與 [ChatGPT 桌面版](https://chatgpt.com/download/) **26.928.20710 以上版本**，能使用本機 Codex 對話和右側外掛分頁。公司工作區可能限制本機外掛。
- [Node.js 24 以上](https://nodejs.org/en/download)，須支援 SQLite，並讓桌面程式能執行 `node`。
- 支援 `codex plugin` 指令的 [Codex CLI](https://learn.chatgpt.com/docs/cli/reference)。直接從 GitHub 安裝還需要 Git。

目前支援 Mac 本機對話。Windows、網頁版、手機及純雲端對話尚未支援。已附編譯好的外掛，使用者不用跑 npm 或設定 API 金鑰。AI 整理需要網路、已登入的 ChatGPT 帳號及可用模型。

## 安裝方式二選一

本機外掛以你的 macOS 帳號權限執行。請先確認來源再安裝。為了相容舊版，指令沿用 `thread-notes` 與 `local-thread-notes`。

### 下載安裝包

1. 從同一個 v0.6.7 Release 下載 `session-note-0.6.7-macos.zip` 與 `SHA256SUMS`。在下載目錄開啟終端機，執行以下指令，確認結果為 OK。

   ```sh
   grep '  session-note-0.6.7-macos.zip$' SHA256SUMS | shasum -a 256 -c -
   ```

2. 解壓縮，把整個資料夾移到固定位置，例如 `~/Applications/session-note`。保留隱藏的 `.agents` 目錄，從本說明檔所在的資料夾開啟終端機。
3. 先檢查環境，確認通過後執行安裝。

   ```sh
   bash scripts/install.sh --check
   bash scripts/install.sh
   ```

安裝程式會將資料夾登記為本機外掛來源並啟用外掛。安裝後請保留原目錄。全程不需要管理員權限。

看到 **Environment OK** 再安裝。顯示 **Session Note 0.6.7 installed and enabled** 代表已安裝並啟用。下圖省略部分輸出，安裝位置以範例路徑表示。

<img src="docs/images/install.png" width="700" alt="終端機顯示環境檢查通過及安裝成功的訊息">

### 從 GitHub 指定版本安裝

等 GitHub 上有 `v0.6.7` 標籤後，就能使用以下指令。

```sh
codex plugin marketplace add zgmfx10azxcv/session-note --ref v0.6.7
codex plugin add thread-notes@local-thread-notes
codex plugin list --marketplace local-thread-notes --json
```

## 第一次使用

1. 打開一段已儲存的本機 Codex 對話，從右側「＋」選「對話筆記」。外掛管理清單會顯示英文名稱 Session Note。
2. 填入「對話目標」及「工作紀錄」，等到顯示「已儲存」或按 ⌘S。
3. 切換到其他對話，再回到原對話確認筆記。「歷史」最多保留 80 個版本，還原會新增一版。

儲存狀態和時間顯示在「對話筆記」旁，對話名稱固定在下一行，以半形方括號顯示，例如 `[接續 Session Note 專案]`。沒有名稱時會隱藏這一行。標題列和歷史版本都使用本機 24 小時制。將游標停在儲存時間上即可查看日期。對話改名後按「重新整理」即可更新。右上角地球圖示可分開設定介面和摘要語言，預設都會自動判斷。支援繁中、簡中、英文、日文、韓文、法文、德文、西班牙文、義大利文及巴西葡萄牙文。

按「AI 整理」會把目前對話的節錄送給 ChatGPT，使用你的帳號額度。確認預覽後按「加入筆記」，摘要會附加到工作紀錄，空白的目標也會一併填入。選「捨棄」會保留原筆記。已使用筆記的對話中，助理也能透過工具讀取或記錄已確認的進度。[查看資料流向及刪除方式](PRIVACY.md)。

### 跟著操作一次

1. 「對話目標」填入「確認工作坊的場地」，在「工作紀錄」寫下「預約前先確認座位數」，等到顯示「已儲存」。
2. 按「AI 整理」看預覽。「捨棄」會保留原文，「加入筆記」會把摘要附加在工作紀錄後面。下圖使用模擬的 Demo 模型。
3. 打開「歷史」查看前一版。「回到筆記」保留目前內容，「還原」會把選取的內容存成新版本。內容相同時不重複存檔。

<img src="docs/images/preview.png" width="315" alt="英文介面的摘要預覽，可捨棄或加入筆記">

### 遇到儲存或切換問題

- **編輯衝突**　依畫面提示逐欄選擇要保留的文字。選「使用已儲存的版本」仍會保留其他欄位的修改。
- **對話已切換**　外掛偵測到對話改變時會清空舊畫面。請在目標對話重新開啟面板。
- **尚未儲存變更**　保持面板開啟，先處理衝突或按「重試」。等到顯示「已儲存」再退出，強制結束程式可能中斷寫入。

## 更新、移除及常見問題

- **更新本機版**　儲存後結束 ChatGPT。將新版本完整解壓到相同位置，包含隱藏檔，再執行 `bash scripts/install.sh`。
- **找不到外掛**　確認是本機對話、工作區允許外掛，並用上面的查詢指令檢查版本和啟用狀態。必要時重新啟動 ChatGPT。
- **無法啟動或載入模型**　檢查 `node -v`、登入狀態與 ChatGPT 安裝位置。外掛優先使用 `/Applications/ChatGPT.app` 裡的引擎，備用路徑為 `/opt/homebrew/bin/codex`。模型清單無法載入時仍可手動編輯。
- **切換來源或 Git 標籤**　先用 `codex plugin marketplace list --json` 檢查來源。確認舊來源只供此外掛使用後，執行下方兩行，再依新來源安裝。安裝程式不會直接覆蓋另一個已註冊的來源。
- **解除安裝**　儲存並關閉筆記後執行第一行。第二行會取消註冊來源，若還有其他外掛使用該來源，請略過。解除安裝後，筆記仍保留在本機。

```sh
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

原創程式碼及文件採 [MIT 授權](LICENSE)。相依套件適用各自的[第三方授權](plugins/thread-notes/THIRD-PARTY.txt)。本專案由社群獨立開發，與 OpenAI 無隸屬關係。開發者請使用完整原始碼包，參閱[開發說明](CONTRIBUTING.md)及[架構文件](SPEC.md)。
