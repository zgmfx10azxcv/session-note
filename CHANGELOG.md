# Changelog · 版本紀錄

## [0.7.0](RELEASE.md) · macOS + Windows 11

- Windows 11 x64 now uses the native desktop app. Install, update or repair with one PowerShell command. The macOS command stays the same.
- Both installers check file hashes and the active plugin. Failed registration and interrupted updates use the same local recovery process. Ambiguous recovery data is preserved.
- 新增 Windows 11 x64 原生支援。安裝、更新與修復共用一行 PowerShell 指令。macOS 沿用原指令。
- 兩個平台都會驗證檔案與啟用狀態。註冊失敗或更新中斷時會嘗試復原，無法確認的紀錄會保留。筆記各自存放於本機。

## 0.6.19 · macOS

- Install, update and repair Session Note with one command. No GitHub account or separate developer tools are required.
- Keep notes and preferences across updates. Recover an interrupted update by running the command again.
- Follow the [English guide](README.md) for setup, troubleshooting and recovery.

- 安裝、更新及修復共用同一行指令，不需 GitHub 帳號或額外安裝開發工具。
- 更新時保留筆記與設定。若更新中斷，可重跑指令復原。
- 安裝、常見問題與修復步驟請參閱[繁體中文指南](README.zh-TW.md)。
