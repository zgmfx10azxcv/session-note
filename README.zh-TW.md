# 對話筆記 Session Note [![macOS v0.6.19](docs/images/version.svg)](CHANGELOG.md)

[English](README.md) · [隱私與資料管理](PRIVACY.md) · [版本說明](RELEASE.md) · [回報安全問題](SECURITY.md)

## 安裝或更新

在 Mac 的「終端機」貼上這一行。安裝、更新和修復都用同一行指令。更新前請先儲存筆記並關閉面板。

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

不需要 GitHub 帳號。指令會從 `stable` 下載並執行[安裝腳本](install.sh)，請先確認腳本內容。安裝程式會核對版本檔案，更新時保留筆記、歷史、勾選狀態及語言設定。

看到 `installed and enabled` 後，請在 ChatGPT Mac 桌面版開啟本機 Codex 對話，從右側「＋」選「對話筆記」。

| 在側邊欄選擇「對話筆記」 | 開啟後的面板（範例筆記） |
| :---: | :---: |
| <img src="docs/images/sidebar.png" width="300" alt="側邊欄新分頁的「開啟」區塊，左上角是「對話筆記」"> | <img src="docs/images/session-note.png" width="300" alt="對話筆記面板顯示已儲存的對話目標、工作紀錄和「AI 整理」按鈕"> |

## 使用方式

每段本機 Codex 對話都有獨立筆記。切換對話時，筆記會跟著切換，回到原對話就能接著做。

1. **記下目標與進度。** 填寫「對話目標」和「工作紀錄」，按 ⌘S 或等到藍點旁顯示「已儲存」。對話名稱旁的核取方框會獨立儲存。
2. **用 AI 整理對話。** 按「AI 整理」預覽摘要。選「加入筆記」會補上空白的目標，並把摘要附加到工作紀錄。選「捨棄」會保留原文。
3. **查看與還原歷史。** 每段對話最多保留 80 個版本。打開「歷史」就能比對內容，還原不同的內容會新增一版。

標題會以 **[對話名稱]** 顯示。對話改名後，按「重新整理」即可更新。儲存時間與歷史紀錄採本機 24 小時制，將游標移到儲存時間上可查看日期。

按右上角的地球圖示，可分別設定介面與摘要語言，兩者預設皆為自動。支援繁中、簡中、英文、日文、韓文、法文、德文、西班牙文、義大利文及巴西葡萄牙文。

## 系統需求

- 請將 [ChatGPT Mac 桌面版](https://chatgpt.com/download/) 放在 `/Applications/ChatGPT.app`，確認能使用本機 Codex 對話、外掛和右側面板。公司工作區可能限制這些功能。
- 外掛使用 ChatGPT 內附的 Codex CLI 和支援 SQLite 的 Node.js 24 以上版本。**免額外安裝 Git、GitHub CLI、Node.js 或 Codex CLI。**
- 目前支援 macOS 本機對話。Windows、手機、網頁版及純雲端對話尚未支援。

## 隱私與 AI 用量

筆記儲存在你的 Mac。外掛在本機執行 Node.js 程式，開發者沒有架設接收筆記的伺服器。在已使用筆記的對話中，助理可讀取當前筆記並記錄已確認的進度。

「AI 整理」會把對話節錄傳給 ChatGPT，使用你的帳號額度。使用時需連網、登入 ChatGPT 並有可用模型，不必另設 API 金鑰。[查看儲存、備份及刪除方式](PRIVACY.md)。

## 儲存與切換問題

- **編輯衝突**　依畫面提示逐欄選擇要保留的文字。選「使用已儲存的版本」仍會保留其他欄位的修改。
- **對話已切換**　外掛偵測到對話改變時會清空舊畫面。請在目標對話重新開啟面板。
- **尚未儲存變更**　保持面板開啟，先處理衝突或按「重試」。等到顯示「已儲存」再退出，強制結束程式可能中斷寫入。

## 常見問題與移除

- **安裝中斷**　等其他安裝程序結束，再執行同一行。若安裝程式提示需等候 15 分鐘，請等候後再試。若仍提示無法安全復原，請保留 `~/Library/Application Support/Session Note` 與 `ThreadNotes`，透過 [Issues](https://github.com/zgmfx10azxcv/session-note/issues) 提供版本與去識別化錯誤訊息。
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
