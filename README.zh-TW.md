# 對話筆記 Session Note  [![v0.6.18](docs/images/version.svg)](CHANGELOG.md)

[English](README.md) · [隱私與資料管理](PRIVACY.md) · [版本紀錄](CHANGELOG.md) · [回報安全問題](SECURITY.md)

## 安裝或更新

在 Mac 終端機貼上這一行。安裝、更新和修復都用同一行。curl 下載成功後才會執行安裝腳本。更新前請儲存筆記並關閉面板。

<!-- private-install -->
```sh
(s=$(curl -qfsSu github https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash -s private <<<"$s")
```

**私人測試版會提示兩次。** 看到 `Enter host password` 時，貼上同一個 [GitHub 個人存取權杖](https://github.com/settings/personal-access-tokens/new)並按 Return。第一次用於下載 GitHub Raw 安裝腳本，第二次用於下載外掛。輸入時畫面不會顯示字元。

建議只授權此儲存庫的 `Contents: Read-only`。請勿輸入 GitHub 帳號密碼，也不要把權杖寫進指令。

<details>
<summary>公開後使用的免登入指令（目前尚未開放）</summary>

儲存庫公開後，安裝與更新都可用下方指令，不需要 GitHub 帳號或權杖。私人期間會收到 404。

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

</details>
<!-- /private-install -->

請先確認信任此專案。指令會執行 `stable` 的[安裝腳本](install.sh)，下載通過測試的版本並核對檔案。看到 `installed and enabled` 後，開啟本機 Codex 對話，從右側「＋」選「對話筆記」。[第一次使用](#第一次使用)

更新會保留筆記、歷史、勾選狀態和語言設定。

## 關於對話筆記

在 ChatGPT Mac 桌面版的本機 Codex 對話旁，記下這次想做的事、已完成的工作和下一步。每段對話有獨立筆記，回到原對話就能接著做。

**v0.6.18 · macOS 測試版**。這是社群外掛，會在你的 Mac 上執行 Node.js 程式，開發者沒有架設接收筆記的伺服器。

<img src="docs/images/session-note-zh-TW.png" width="315" alt="深色模式的對話目標和工作紀錄"> <img src="docs/images/languages.png" width="315" alt="介面使用繁體中文，摘要選擇日文">

圖片取自測試面板，使用虛構的工作坊範例。

## 系統需求

- 請將 [ChatGPT 桌面版](https://chatgpt.com/download/) 放在 `/Applications/ChatGPT.app`，確認能使用本機 Codex 對話與右側外掛。公司工作區可能限制此功能。
- 使用 macOS 內建工具與 ChatGPT 內附的 Codex CLI、支援 SQLite 的 Node.js 24 以上版本。**免額外安裝 Git、GitHub CLI、Node.js 或 Codex CLI。**
- 本機驗證環境為 Apple 矽晶片、macOS 27.3、ChatGPT 26.1215.41732。自動化測試另涵蓋 macOS 15 與 GitHub 最新 macOS 執行環境的 Node.js 24、26。其他桌面版組合未逐一驗證。

目前支援 Mac 本機對話。Windows、網頁版、手機及純雲端對話尚未支援。已附編譯好的外掛，使用者不用跑 npm 或設定 API 金鑰。AI 整理需要網路、已登入的 ChatGPT 帳號及可用模型。

## 第一次使用

1. 打開一段已儲存的本機 Codex 對話，從右側「＋」選「對話筆記」。外掛管理清單會顯示英文名稱 Session Note。
2. 填入「對話目標」及「工作紀錄」，等到顯示「已儲存」或按 ⌘S。
3. 切換到其他對話，再回到原對話確認筆記。「歷史」最多保留 80 個版本，還原會新增一版。

標題左側的核取方框會依對話分別記住勾選狀態。勾選或取消都不會修改筆記內容或新增版本。新對話還沒有可讀取的紀錄時，可以先寫筆記，面板會在背景重試。

第一行顯示核取方框與粗體對話名稱，例如 **[工作坊場地規劃]**。未命名時顯示「對話筆記」。第二行左側顯示儲存狀態和時間，右側依序是重新整理、歷史版本與語言設定。標題列和歷史版本都使用本機 24 小時制。將游標停在儲存時間上即可查看日期。對話改名後按「重新整理」即可更新。右上角地球圖示可分開設定介面和摘要語言，預設都會自動判斷。支援繁中、簡中、英文、日文、韓文、法文、德文、西班牙文、義大利文及巴西葡萄牙文。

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

## 常見問題與移除

- **安裝中斷**　等其他安裝程序結束，再執行同一行。新版會檢查並復原中斷的更新。若 v0.6.14 或 v0.6.15 曾中斷，等 15 分鐘再試。若仍提示無法安全復原，請保留 `~/Library/Application Support/Session Note` 與 `ThreadNotes`，透過 [Issues](https://github.com/zgmfx10azxcv/session-note/issues) 提供版本與去識別化錯誤訊息。
- **檔案遺失或損壞**　重跑同一行即可重建外掛。若出現 SN-01 或 SN-02，請依下方修復步驟操作。
- **看到 Previous files saved**　檔案有差異或夾帶其他檔案時，舊目錄會保留於 `~/Library/Application Support/Session Note/backup-*`。清理備份前請先確認內容。個人檔案請放在 `marketplace` 以外的位置。
- **權限或檔案驗證失敗**　確認個人「資源庫」可寫入、磁碟空間足夠，使用一般帳號重試。請勿使用 sudo。若仍顯示檔案不符，停止安裝並依[安全通報說明](SECURITY.md)回報。
- **下載失敗**　請確認網路後重試。若仍然失敗，請確認使用最新版指令且可存取儲存庫。
- **找不到外掛**　確認使用本機對話，工作區允許外掛。必要時重新啟動 ChatGPT。
- **無法啟動或載入模型**　確認 ChatGPT 位於「應用程式」且已登入。模型清單無法載入時仍可手動編輯。
- **來源衝突**　安裝程式不會覆蓋其他來源。若已從本機開發目錄安裝，請依[維護說明](CONTRIBUTING.md)更新。
- **解除安裝**　先儲存並關閉筆記。下方第二行會移除外掛，第三行會取消註冊專用來源。若還有其他外掛使用該來源，請略過第三行。筆記仍保留在本機。

```sh
export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin:$PATH"
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

取消註冊後，可從 Finder 移除 `~/Library/Application Support/Session Note/marketplace`。請保留存放筆記的 `~/Library/Application Support/ThreadNotes`。

### 安裝目錄遺失或無法辨識時如何修復

先儲存筆記並關閉面板。以下步驟只適用於透過本文指令安裝的專用來源 `local-thread-notes`。若使用開發目錄或不確定來源，請保留原狀並回報錯誤。請勿移動或刪除存放筆記的 `~/Library/Application Support/ThreadNotes`。

- **SN-01　安裝目錄遺失**　執行上方「解除安裝」的三行指令，清除失效的註冊紀錄。略過 Finder 清理步驟，重新執行安裝指令。
- **SN-02　plugin.json 或 marketplace.json 遺失或無法辨識**　執行上方「解除安裝」的三行指令。確認取消註冊後，在 Finder 開啟 `~/Library/Application Support/Session Note`，將 `marketplace` 改成尚未使用的名稱，例如 `marketplace-saved`。保留這份備份，再執行安裝指令。

如果取消註冊失敗，請停止操作並保留原資料夾。更新中斷時，重跑指令後請查看終端機顯示的備份位置。若看到 `Keep the previous files in`，請在 Finder 選「前往 → 前往資料夾」並貼上提示中的完整路徑。原檔可能仍在隱藏的 `.update-*/previous` 目錄中。

## 授權

原創程式碼及文件採 [MIT 授權](LICENSE)。相依套件適用各自的[第三方授權](plugins/thread-notes/THIRD-PARTY.txt)。本專案由社群獨立開發，與 OpenAI 無隸屬關係。開發者請使用 Git 取得原始碼，參閱[開發說明](CONTRIBUTING.md)及[架構文件](SPEC.md)。
