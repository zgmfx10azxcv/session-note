# Session Note for Windows 11. The build pins each file to a release tag.
& {
    $ErrorActionPreference = 'Stop'
    $release = 'v0.7.1'
    # The MCP launcher runs Windows PowerShell even when this command uses pwsh.
    $shell = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
    # Try a harmless local file in the actual launcher process. This also
    # works with a customized PSModulePath and never changes execution policy.
    $probe = Join-Path ([IO.Path]::GetTempPath()) ('sn-check-' + [guid]::NewGuid().ToString('N') + '.ps1')
    try {
        [IO.File]::WriteAllText($probe, "'SN-READY'")
        $ready = & $shell -NoLogo -NoProfile -NonInteractive -File $probe 2>&1
        if ($LASTEXITCODE -ne 0 -or "$ready" -ne 'SN-READY') { throw 'Unavailable' }
    } catch {
        throw 'SN-03: Cannot run a local Windows PowerShell script. Check temporary folder access and ask your administrator about script policy. No policy was changed.'
    } finally {
        if ([IO.File]::Exists($probe)) { [IO.File]::Delete($probe) }
    }
    $package = Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1
    if (-not $package) { throw 'Install or update ChatGPT for Windows.' }
    $resources = Join-Path $package.InstallLocation 'app\resources'
    $node = Join-Path $resources 'cua_node\bin\node.exe'
    if (!(Test-Path -LiteralPath $node -PathType Leaf) -or
        !(Test-Path -LiteralPath (Join-Path $resources 'codex.exe') -PathType Leaf)) {
        throw 'Update ChatGPT for Windows to get the bundled runtime.'
    }
    & $node -e 'process.exit(parseInt(process.versions.node) >= 24 && typeof require(process.argv[1]).DatabaseSync === process.argv[2] ? 0 : 1)' node:sqlite function
    if ($LASTEXITCODE -ne 0) { throw 'Update ChatGPT for Windows to get SQLite support.' }

    $base = Join-Path $env:LOCALAPPDATA 'Session Note'
    $folder = [IO.Directory]::CreateDirectory($base)
    if ($folder.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected installation folder redirection.' }
    $acl = if ($PSVersionTable.PSEdition -eq 'Core') {
        [IO.FileSystemAclExtensions]::GetAccessControl($folder)
    } else { $folder.GetAccessControl() }
    if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) {
        throw 'Unexpected installation folder owner.'
    }

    $files = [ordered]@{
        '.agents/plugins/marketplace.json' = @('.agents/plugins/marketplace.json', 'b8c55953813723430929c24e2d606ac840a6592fb551f21e1b12876c6f50edf2')
        'LICENSE' = @('LICENSE', '9df164c91d7ba62ef1603cd79c86a4b09be46ab15a8fed439ea72d7b704126f4')
        'plugins/thread-notes/plugin.json' = @('plugins/thread-notes/plugin.json', '811be5e7479cefadb86c590c215141fbd2ca3111631b9a175899a566a7ba9b44')
        'plugins/thread-notes/mcp.json' = @('scripts/windows/mcp.json', 'f5405f5386593f62c781c81760aa4448281fe934c33a51afa2f5874d201cb73d')
        'plugins/thread-notes/panel.html' = @('plugins/thread-notes/panel.html', '69f912b0bd6edb48e71343771ce644de26f52bc19656d4ae553e9f115f7d8adb')
        'plugins/thread-notes/server.cjs' = @('plugins/thread-notes/server.cjs', '4eaba4fe8347f355c327a60742f1cbdd2728989a191ea0e268e43e555f11b2bb')
        'plugins/thread-notes/assets/icon.svg' = @('plugins/thread-notes/assets/icon.svg', '44ec7381ccdb3bc15c12fc0abdc3ccf8165d228b282279d44286984111177216')
        'plugins/thread-notes/THIRD-PARTY.txt' = @('plugins/thread-notes/THIRD-PARTY.txt', '918b82868433ce5d564210d73243d9ba010b4a21e2db0e41c7ff04a1572922f0')
        'plugins/thread-notes/skills/thread-notes/SKILL.md' = @('plugins/thread-notes/skills/thread-notes/SKILL.md', 'a4355fd17424682f1b2d1b4b0065ff9d2d33ddde2cdb5348b0b5b481534e67b1')
        'plugins/thread-notes/run.ps1' = @('scripts/windows/run.ps1', '250c8d6a722f20bf55132a53de7da5d89debf8dc0e132fa03231dac2b91010cd')
        'scripts/runtime-sha256.json' = @('scripts/windows/runtime-sha256.json', '002a500bfa3907f2de3260011cf8a65aafd6fb2479c0474934c9ce04c81dda05')
        'package.json' = @('package.json', '1759c35010fe38dc0d66c5aacd72e7e01cfb757fd09775875bf1cb9d09a1d710')
        'scripts/install.mjs' = @('scripts/install.mjs', '30c0de2aff01dbb151a0265aa9e228d9511618234fcac2121d87d2599ab0c955')
        'scripts/disable.mjs' = @('scripts/disable.mjs', 'd2802d08082c1ae0feabf841af63475844fcbb4e9259fa9d89c69103badbe32f')
        'scripts/managed.mjs' = @('scripts/managed.mjs', 'b647be63fab55ef55a09450f9b2b3ac618d0658efd123581c47f1139809b549e')
        'scripts/transaction.mjs' = @('scripts/transaction.mjs', '1ce5d3f38b5562a5c3439228a8b9bc7272caef7a68a39f446f788e63cdfc16f9')
        'scripts/check.mjs' = @('scripts/check.mjs', 'f08131de3f30ff1ebb64d36f5560d56312ba598568d8e1a3358bd6b0788b97e2')
        'scripts/runtime.mjs' = @('scripts/runtime.mjs', 'b0b78cf9817504e4b1e80fd97b18d6dbd87e699c3307b78c7b3dbe87a84cbc98')
    }
    $work = Join-Path ([IO.Path]::GetTempPath()) ('session-note-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        $ProgressPreference = 'SilentlyContinue'
        foreach ($item in $files.GetEnumerator()) {
            $path = Join-Path $work $item.Key
            [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($path)) | Out-Null
            $source, $expected = $item.Value
            $url = "https://raw.githubusercontent.com/zgmfx10azxcv/session-note/$release/$source"
            Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $path -TimeoutSec 60
            $sha = [Security.Cryptography.SHA256]::Create()
            try {
                $hash = [BitConverter]::ToString($sha.ComputeHash([IO.File]::ReadAllBytes($path))).Replace('-','')
            } finally { $sha.Dispose() }
            if ($hash -ne $expected) { throw "Checksum mismatch for $source. Installation stopped." }
        }
        & $node (Join-Path $work 'scripts\check.mjs')
        if ($LASTEXITCODE -ne 0) { throw 'Session Note verification failed.' }
        & $node (Join-Path $work 'scripts\install.mjs') --managed
        if ($LASTEXITCODE -ne 0) { throw 'Session Note installation failed. See the preceding error and README.' }
    } finally {
        Remove-Item -LiteralPath $work -Recurse -Force
    }
}
