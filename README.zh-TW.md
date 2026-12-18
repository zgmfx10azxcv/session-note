# 對話筆記 Session Note

[English](README.md) · [隱私與資料管理](PRIVACY.md) · [版本紀錄](CHANGELOG.md) · [回報安全問題](SECURITY.md)

## 安裝或更新 v0.6.13

在 Mac 的終端機貼上這一行。更新前，先儲存筆記並關閉面板。

```sh
(d=$(mktemp -d) || exit 1; trap 'rm -rf -- "$d"' EXIT; git -c advice.detachedHead=false clone -q --depth 1 -b v0.6.13 https://github.com/zgmfx10azxcv/session-note.git "$d" && bash "$d/scripts/install.sh" --github)
```

看到 `Session Note 0.6.13 installed and enabled` 後，開啟本機 Codex 對話，從右側「＋」選「對話筆記」。[第一次使用](#第一次使用)

**私人測試版**需要 Git 能透過 HTTPS 讀取此儲存庫。指令會在暫存目錄下載並執行 [v0.6.13 安裝程式](scripts/install.sh)，結束時清除該暫存目錄。更新會保留筆記、歷史、勾選狀態和語言設定。

<details>
<summary>Git 與 GitHub CLI 登入不同帳號？</summary>

若有權限的帳號已登入 GitHub CLI，改用下列這一行即可安裝或更新。這個方式只在執行期間使用該帳號，不會修改全域 Git 設定。

```sh
(s=$(gh api 'repos/zgmfx10azxcv/session-note/contents/scripts/github.sh?ref=v0.6.13' -H 'Accept: application/vnd.github.raw+json') && bash -c "$s")
```

</details>

## 關於對話筆記

在 ChatGPT Mac 桌面版的本機 Codex 對話旁，記下這次想做的事、已完成的工作和下一步。每段對話有獨立筆記，回到原對話就能接著做。

**v0.6.13 · macOS 測試版**。這是社群外掛，會在你的 Mac 上執行 Node.js 程式，開發者沒有架設接收筆記的伺服器。

<img src="docs/images/session-note-zh-TW.png" width="315" alt="深色模式的對話目標和工作紀錄"> <img src="docs/images/languages.png" width="315" alt="介面使用繁體中文，摘要選擇日文">

圖片取自測試面板，使用虛構的工作坊範例。

## 系統需求

- macOS 與 [ChatGPT 桌面版](https://chatgpt.com/download/) **26.928.20710 以上版本**，能使用本機 Codex 對話和右側外掛分頁。公司工作區可能限制本機外掛。
- 安裝與更新需要 Git。若 Mac 提示缺少開發者工具，請依提示安裝後重跑同一行指令。
- 優先使用 ChatGPT 內附的 Codex 和 Node.js。若找不到相容版本，先更新 ChatGPT，或另外安裝支援外掛的 [Codex CLI](https://learn.chatgpt.com/docs/cli/reference) 和支援 SQLite 的 [Node.js 24 以上](https://nodejs.org/en/download)。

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

- **下載失敗**　確認 Git 已登入有權限的 GitHub 帳號，能透過 HTTPS 存取私人儲存庫，再執行同一行指令。
- **找不到外掛**　確認使用本機對話，工作區允許外掛。必要時重新啟動 ChatGPT。
- **無法啟動或載入模型**　確認 ChatGPT 位於「應用程式」且已登入。模型清單無法載入時仍可手動編輯。
- **來源衝突**　安裝程式不會覆蓋其他來源。若已從本機開發目錄安裝，請依[維護說明](CONTRIBUTING.md)更新。
- **解除安裝**　先儲存並關閉筆記。下方第二行會移除外掛，第三行會取消註冊專用來源。若還有其他外掛使用該來源，請略過第三行。筆記仍保留在本機。

```sh
export PATH="/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin:$PATH"
codex plugin remove thread-notes@local-thread-notes
codex plugin marketplace remove local-thread-notes
```

原創程式碼及文件採 [MIT 授權](LICENSE)。相依套件適用各自的[第三方授權](plugins/thread-notes/THIRD-PARTY.txt)。本專案由社群獨立開發，與 OpenAI 無隸屬關係。開發者請使用 Git 取得原始碼，參閱[開發說明](CONTRIBUTING.md)及[架構文件](SPEC.md)。
