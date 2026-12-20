# Release checklist · 公開發佈檢查

## While private · 私人測試期間

- Follow the [promotion procedure](CONTRIBUTING.md#promote-a-tested-version). Verify main, the tag and stable refer to the same tested commit. 保留版本標籤，確認同一提交在三個來源的測試全數通過。
- Review all reachable branches, tags, pull requests, screenshots and Actions logs for personal data and credentials. Run `python3 scripts/verify.py` and check Dependabot alerts. 公開前複查歷史紀錄，不把測試資料庫、權杖或私人路徑放入專案。
- Confirm the release description, [privacy terms](PRIVACY.md), [security policy](SECURITY.md) and bundled notices. Confirm permission before changing visibility or publishing a Release. 變更可見性與發布 Release 前確認授權。

- Run `python3 scripts/verify.py --public --preview` to test the public instructions without changing any files. 私人期間先在記憶體中驗證公開版指令、常見問題和雙語版本說明。

## At public launch · 取得公開授權後

1. Replace each marked `private-install` section (including the markers) with its anonymous shell block. Remove private token advice from the installation, troubleshooting and release notes. Change the default in `scripts/github.sh` to `public`. Run `python3 scripts/verify.py --public` and `npm test` before promotion. 兩份 README 只保留免登入指令，移除私人權杖提示，切換相容腳本的預設模式並執行公開版檢查。
2. In repository settings, protect main and stable against force pushes and deletion, require successful checks before promotion, and restrict tag changes. Protect stable from automatic merges. 設定分支及版本標籤保護，避免未驗證的提交進入 stable。
3. Enable private vulnerability reporting, secret scanning and push protection where supported. Confirm Dependabot alerts and review workflows for fork approval. 開啟私人漏洞通報、秘密掃描和推送保護，確認安全警示及外部貢獻的工作流程權限。
4. Without credentials, compare the Raw script with the verified file and test both README commands in clean macOS profiles, including an update and uninstall. 不帶權杖驗證真實下載、安裝、更新及移除，並確認虛構資料保留。
5. Publish the approved tag with [bilingual notes](RELEASE.md). Do not upload runtime packages, private data or logs. 使用已通過驗證的版本和雙語說明，無須另外上傳安裝包。
