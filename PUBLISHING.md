# Release checklist

1. Follow the [build and promotion procedure](CONTRIBUTING.md#promote-a-tested-version). Run `python3 scripts/verify.py --public` and confirm both READMEs use the same commands for both platforms.
2. Review screenshots for personal data, release notes, third-party notices, dependency alerts and the [security policy](SECURITY.md). Check that logs and tracked files contain no credentials or personal data.
3. Keep automated workflows disabled. When preparing a clean publication copy, export the tested files without Git history or workflow definitions. Keep that copy local until publication is approved. Check private vulnerability reporting and protections on `main`, `stable` and release tags. Promote only the tested commit. Never move an existing tag.
4. Compare both Raw installers with the tested files. Verify anonymous installation, upgrade and removal in isolated macOS and Windows profiles once public. Confirm notes and preferences survive.
5. Publish the approved tag with [bilingual notes](RELEASE.md). Distribution uses the source tag and the installer on `stable`. Do not attach separate installation packages.
