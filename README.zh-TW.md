# 對話筆記 Session Note [![macOS + Windows 11 v0.7.1](docs/images/version.svg)](CHANGELOG.md)

[English](README.md) · [隱私與資料管理](PRIVACY.md) · [版本說明](RELEASE.md) · [回報安全問題](SECURITY.md)

## 系統需求

- 使用最新版 [ChatGPT 桌面版](https://chatgpt.com/download/)，確認能開啟本機 Codex 對話、外掛與右側面板。僅支援本機對話。
- **macOS**　ChatGPT 26.928.20710 以上，安裝在 `/Applications/ChatGPT.app`。
- **Windows 11 x64**　使用原生桌面版（套件 `OpenAI.Codex`），需允許 Windows PowerShell 5.1 執行本機指令碼。
- 使用應用程式內附的 Node.js 24 以上版本（含 SQLite）與 Codex CLI。**不用另裝 WSL、Node.js、Codex CLI、Git 或 GitHub CLI。**

## 安裝或更新

更新前先儲存筆記並關閉面板。請用一般使用者帳號執行。

### macOS 終端機

```sh
(s=$(curl -qfsSL https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.sh) && bash <<<"$s")
```

### Windows 11 · Windows PowerShell 5.1

```powershell
& ([scriptblock]::Create((Invoke-RestMethod -UseBasicParsing https://raw.githubusercontent.com/zgmfx10azxcv/session-note/stable/install.ps1 -ErrorAction Stop)))
```

安裝程式會啟動外掛並檢查回應。看到 `installed and enabled` 後，重新啟動 ChatGPT，開啟本機 Codex 對話。

- **macOS**　在右側欄按「＋」，選「對話筆記」。
- **Windows 11**　按右上角的「顯示分頁」，在「更多工具與捷徑選項」選「對話筆記」。英文介面顯示為 **Session Note**。

### 面板畫面

以下是兩台電腦透過本機測試程式擷取的 v0.7.1 外掛面板。內容為範例對話，兩個平台都支援明暗主題及語言切換。

| macOS · 繁體中文 | Windows 11 · English |
| :---: | :---: |
| <img src="docs/images/session-note.png" width="340" alt="macOS 淺色面板，週末攝影展的目標、工作紀錄與 AI 整理按鈕"> | <img src="docs/images/windows.png" width="340" alt="Windows 11 深色面板，攝影展的工作紀錄與 Summarize 按鈕"> |

<details>
<summary>查看 macOS 側邊欄入口</summary>

<img src="docs/images/sidebar.png" width="300" alt="在側邊欄新分頁的開啟區塊選擇對話筆記">

</details>

## 使用方式

每段本機 Codex 對話都有獨立筆記。切換對話時，筆記會跟著切換，回到原對話就能接著做。

1. **釘選對話筆記。** 點選右上角的「顯示分頁」，再點「⋯」開啟三點選單。找到「對話筆記」並釘選，之後就能從側邊欄直接開啟。
<img width="1280" height="798" alt="CleanShot 2026-12-20 at 23 16 23" src="https://github.com/user-attachments/assets/b7e753f6-d347-4a3a-b228-2845f80aca8f" />
 
2. **記下目標與進度。** 填寫「對話目標」和「工作紀錄」，按 ⌘S（Windows 用 Ctrl+S）或等到藍點旁顯示「已儲存」。對話名稱旁的核取方框會獨立儲存。
3. **用 AI 整理對話。** 按「AI 整理」預覽摘要。選「加入筆記」會補上空白的目標，並把摘要附加到工作紀錄。選「捨棄」會保留原文。
4. **查看與還原歷史。** 每段對話最多保留 80 個版本。打開「歷史」就能比對內容，還原不同的內容會新增一版。

標題會以 **[對話名稱]** 顯示。對話改名後，按「重新整理」即可更新。

按右上角的地球圖示，可分別設定介面與摘要語言，兩者預設皆為自動。支援繁中、簡中、英文、日文、韓文、法文、德文、西班牙文、義大利文及巴西葡萄牙文。

## 隱私與 AI 用量

首次在已儲存的本機 Codex 對話中開啟「對話筆記」時，外掛會在你的電腦上自動建立 SQLite 資料庫。你不需要另外安裝或設定 SQLite。

| 系統 | 資料庫預設位置 |
| --- | --- |
| macOS | `~/Library/Application Support/ThreadNotes/notes.sqlite3` |
| Windows 11 | `%LOCALAPPDATA%\ThreadNotes\notes.sqlite3` |

**更新或解除安裝外掛都會保留本機筆記、歷史版本、勾選狀態及語言設定。** [查看備份與刪除方式](PRIVACY.md)。

在使用「對話筆記」的對話中，助理可讀取當前筆記並記錄已確認的進度。

「AI 整理」會把對話節錄傳給 ChatGPT，使用你已登入帳號的額度，不必另設 API 金鑰。

## 解除安裝

儲存筆記並關閉面板。只在來源為本外掛專用時才執行最後一行。若有錯誤請停止。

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

解除註冊後可移除安裝目錄中的 `marketplace`。請保留筆記目錄。

| 系統 | 安裝目錄 | 筆記目錄 |
| --- | --- | --- |
| macOS | `~/Library/Application Support/Session Note` | `~/Library/Application Support/ThreadNotes` |
| Windows 11 | `%LOCALAPPDATA%\Session Note` | `%LOCALAPPDATA%\ThreadNotes` |

## 常見問題

- **SN-03 · Windows 無法執行本機指令碼**　請確認暫存資料夾可寫入，在 Windows PowerShell 5.1 執行 `Get-ExecutionPolicy -List` 查看限制。若組織限制指令碼，請聯絡系統管理員。安裝程式不會變更執行原則。
- **SN-04 · 外掛未能啟動**　確認桌面版已更新。關閉 ChatGPT，檢查本機腳本執行權限，再執行安裝指令。若顯示 `Recovery failed`，請保留畫面列出的資料夾，不要手動刪除復原紀錄。
- **下載或驗證失敗**　舊版仍保留。檢查網路、磁碟空間與寫入權限。若雜湊不符持續發生，請停止並參閱[安全說明](SECURITY.md)。
- **更新中斷或檔案被占用**　先等其他安裝程序結束，關閉 ChatGPT，再執行原指令。安裝程式會嘗試復原。若提示等候 15 分鐘，請等候後再試。舊檔有差異或額外檔案時，會保存在安裝目錄的 `backup-*`。
- **找不到外掛或模型**　確認應用程式已更新、登入且允許外掛，重新啟動後再按「重新整理」。Windows 若禁止執行腳本，請洽系統管理員。無法取得模型時仍能手動記錄。
- **儲存衝突或切換對話**　逐欄解決衝突，等到「已儲存」後再關閉。在目標對話重新開啟面板。

### 安裝目錄遺失或無法辨識時如何修復

只適用於上方指令建立的專用來源 `local-thread-notes`。開發目錄或其他來源請保持原狀，參閱[開發說明](CONTRIBUTING.md)。

1. **SN-01** 註冊目錄遺失。依系統執行[解除安裝](#解除安裝)的指令，略過刪除資料夾的步驟，重新安裝。
2. **SN-02** 無法識別外掛或來源。解除註冊後，將安裝目錄中的 `marketplace` 改成未使用的名稱，例如 `marketplace-saved`，再重新安裝。
3. 若解除註冊失敗、復原紀錄無法辨識或仍無法復原，請停止操作。保留整個安裝目錄（含隱藏的 `.update-*/previous` 和畫面列出的備份路徑）及筆記目錄，至 [Issues](https://github.com/zgmfx10azxcv/session-note/issues) 提供版本與移除個資後的錯誤訊息。

## 授權

原創程式碼及文件採 [MIT 授權](LICENSE)。相依套件適用各自的[第三方授權](plugins/thread-notes/THIRD-PARTY.txt)。本專案由社群獨立開發，與 OpenAI 無隸屬關係。開發者請使用 Git 取得原始碼，參閱[開發說明](CONTRIBUTING.md)及[架構文件](SPEC.md)。
