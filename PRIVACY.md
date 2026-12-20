# Privacy and local data · 隱私與本機資料

## English

Session Note runs under your local OS account. The project has no developer-run storage service, analytics endpoint or automatic note sync. ChatGPT, your operating system and your backup software have their own settings and data practices.

| Action | What happens |
| --- | --- |
| Discover or open the panel | The plugin can read the saved UI preference and system language settings. It uses the host chat ID to look up this note. Through the desktop engine it requests the saved chat name, the configured model, account type and available models. Opening does not request a summary. |
| Edit or restore | The plugin stores the goal, work log, author, timestamps and up to 80 revisions per conversation in a local SQLite file. The sidebar checkbox is stored per chat outside the revision history and is private to the panel. Two language preferences are shared across local chats. It derives a key from the chat ID using SHA-256. This does not encrypt the note. |
| Use the assistant | The assistant can call `read_thread_note` and `update_thread_note` for the current chat. A read makes its active fields and summary language available to the model. In a chat already using notes the skill permits recording confirmed decisions or milestones. |
| Click Summarize | The plugin requests user text, submitted choices and final replies from the current conversation. It prioritizes the opening and up to 24 recent turns, subject to length limits. It sends selected text and language instructions to ChatGPT in a temporary session using your account. It excludes attachment payloads, tool output and progress messages. Text previously pasted or repeated in the conversation can still be included. |
| Discard or cancel | A preview reaches the editor only after acceptance. Canceling or discarding cannot retract text already sent or undo usage. The temporary session is not a promise of zero service-side retention. |

**Avoid entering secrets.** The summary filter attempts to mask quoted password fields, bearer values, common GitHub tokens and Mac home-directory paths and Windows drive or network paths before sending excerpts and before displaying drafts. It may miss some values or remove nearby text. Manual notes are saved as typed. Existing editor fields are not directly included in the summary request. To keep sensitive text away from the model, avoid summarizing chats containing it and avoid making it available through assistant tools. See [OpenAI’s privacy policy](https://openai.com/policies/privacy-policy/) for the service.

### Storage, backup and deletion

The default file is `~/Library/Application Support/ThreadNotes/notes.sqlite3` on macOS and `%LOCALAPPDATA%\ThreadNotes\notes.sqlite3` on Windows. macOS uses owner-only file creation. Windows checks the folder owner and inherits profile permissions. There is no separate encryption layer. The storage boundary is your OS user, with no separate database for each ChatGPT login. Other processes running as that OS user may have access. A new or forked chat has a separate record. Renaming a chat keeps its existing record.

Deleting a chat or uninstalling the plugin leaves local data in place. Clearing the editor may leave past versions. To back up or remove **all** local notes, revisions, checkbox states and language settings, first close ChatGPT and other clients using this plugin. On Windows, open `%LOCALAPPDATA%\ThreadNotes` in File Explorer. On macOS, in Finder choose **Go → Go to Folder** and enter `~/Library/Application Support/ThreadNotes`. Copy the entire folder to protected storage for a backup. To remove the local data, move the original folder to Trash only after checking what you intend to delete. Deleting local data does not remove backups, chat messages or data previously sent to ChatGPT. The plugin has no per-chat history purge command.

## 繁體中文

外掛在你的作業系統使用者帳號下執行。開發者沒有提供雲端筆記資料庫、行為追蹤或自動同步服務。ChatGPT、作業系統及備份軟體各自有資料處理設定。

- **開啟面板**　外掛會讀取語言偏好及目前對話的筆記，並透過桌面引擎查詢對話名稱、模型、帳號類型與可用模型。單純開啟不會要求 AI 產生摘要。
- **編輯及還原**　對話目標、工作紀錄、編輯者類型、時間與每段最多 80 個版本保存在本機。核取狀態依對話分開儲存，僅供面板使用，不列入歷史版本。介面與摘要語言為跨對話共用設定。對話識別碼以 SHA-256 衍生索引，筆記正文沒有額外加密。
- **助理讀寫**　助理可以透過工具存取目前對話的筆記。讀取時，模型會取得兩個欄位及摘要語言。在已使用筆記的對話裡，助理可記錄已確認的決定或進度。
- **AI 整理**　外掛使用你的 ChatGPT 帳號，把對話節錄和語言指示送到臨時工作階段。節錄可能包含使用者訊息、選項回答及助理最後回覆，長對話優先取開頭與最近 24 輪，另有字數限制。附件本體、工具輸出與進度訊息會排除。編輯器欄位不直接放進摘要要求，但已在對話出現過的內容仍可能被收錄。
- **捨棄或取消**　預覽需經接受才會加入筆記。取消無法收回已送出的內容或使用額度。臨時工作階段不保證服務端零留存。送出節錄前和顯示摘要前，外掛會嘗試遮蔽常見的 JSON 密碼欄位、Bearer 憑證、GitHub 權杖及 Mac 家目錄路徑、Windows 磁碟及網路路徑。手寫筆記仍按原文儲存。過濾可能遺漏敏感內容，也可能移除相鄰文字，請避免輸入密碼、金鑰或機密資料。[OpenAI 隱私權政策](https://openai.com/policies/privacy-policy/)

### 儲存、備份與刪除

macOS 預設資料庫為 `~/Library/Application Support/ThreadNotes/notes.sqlite3`，Windows 為 `%LOCALAPPDATA%\ThreadNotes\notes.sqlite3`。Windows 會檢查目錄擁有者，沿用使用者目錄權限。兩個平台均未另行加密。同一個作業系統使用者登入不同 ChatGPT 帳號時，仍共用同一個資料庫。相同作業系統使用者權限下的其他程式可能存取該檔案。對話改名會保留原筆記，分支和新對話各自建立紀錄。

移除外掛或刪除對話後，筆記仍會保留。清空欄位也可能留下歷史版本。目前沒有單獨清除某一段對話所有歷史的指令。

若要備份或移除**全部筆記、歷史版本、核取狀態及語言設定**，請先關閉 ChatGPT 及其他正在使用外掛的程式。Windows 請在檔案總管開啟 `%LOCALAPPDATA%\ThreadNotes`。macOS 請在 Finder 選擇「前往 → 前往檔案夾」，輸入 `~/Library/Application Support/ThreadNotes`。備份時請複製整個資料夾到受保護的位置。若確認要刪除全部本機資料，再將原資料夾移到垃圾桶。此操作不會刪除既有備份、對話訊息或先前已傳給 ChatGPT 的內容。
