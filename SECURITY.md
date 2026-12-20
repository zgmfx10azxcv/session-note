# Security reports

Use the repository’s **Security → Report a vulnerability** option when available. Include the plugin version, OS and bundled Node versions, impact, and the smallest reproduction using fictional data. If private reporting is unavailable, open an issue asking the maintainer to enable it. Leave the technical details out of that public request.

Never attach a real conversation, notes database, account credentials, API keys, private file paths or unredacted logs. Reports are triaged against the current release. Please identify older versions if a regression is involved.

Local MCP servers run with your user permissions. Review `plugins/thread-notes/mcp.json` on macOS or `scripts/windows/mcp.json` and `scripts/windows/run.ps1` on Windows, along with the installer, the source and the prebuilt artifacts before enabling a new version. The [privacy guide](PRIVACY.md) explains the local database, assistant tools and optional summary workflow.

## 安全問題

若 GitHub 專案已開啟私人通報，請從「Security → Report a vulnerability」送出。若選項尚未開啟，請只在公開 Issue 請維護者啟用私人通報。請勿公開漏洞細節、真實對話、筆記資料庫、密碼、金鑰或未遮蔽的紀錄。
