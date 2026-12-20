# Session Note for Windows 11. The build pins each file to a release tag.
& {
    $ErrorActionPreference = 'Stop'
    $release = 'v0.7.0'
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
        'plugins/thread-notes/plugin.json' = @('plugins/thread-notes/plugin.json', 'd1bebbc0513d1a5faa25e12868bead8c5f17427e5258535a232f4b55d9c47b52')
        'plugins/thread-notes/mcp.json' = @('scripts/windows/mcp.json', 'f5405f5386593f62c781c81760aa4448281fe934c33a51afa2f5874d201cb73d')
        'plugins/thread-notes/panel.html' = @('plugins/thread-notes/panel.html', 'd01d7df1389a51596b9d330b0857894590e5699be469ffc06cf0c46d5e3cf29b')
        'plugins/thread-notes/server.cjs' = @('plugins/thread-notes/server.cjs', '21bdbc466846f3ba5f73d285be147e52e27a369cbff675b96432a733c6635200')
        'plugins/thread-notes/assets/icon.svg' = @('plugins/thread-notes/assets/icon.svg', '44ec7381ccdb3bc15c12fc0abdc3ccf8165d228b282279d44286984111177216')
        'plugins/thread-notes/THIRD-PARTY.txt' = @('plugins/thread-notes/THIRD-PARTY.txt', '918b82868433ce5d564210d73243d9ba010b4a21e2db0e41c7ff04a1572922f0')
        'plugins/thread-notes/skills/thread-notes/SKILL.md' = @('plugins/thread-notes/skills/thread-notes/SKILL.md', 'a4355fd17424682f1b2d1b4b0065ff9d2d33ddde2cdb5348b0b5b481534e67b1')
        'plugins/thread-notes/run.ps1' = @('scripts/windows/run.ps1', '250c8d6a722f20bf55132a53de7da5d89debf8dc0e132fa03231dac2b91010cd')
        'scripts/runtime-sha256.json' = @('scripts/windows/runtime-sha256.json', '9c82ae0cfd01ab42ba935a95ca3f319eae923718d83359b0cf6b66f1001edaf1')
        'package.json' = @('package.json', '83f7cb21e3de41cddf5416c1cc39c7fc59d0410f3ae183e583ffa7b9b233acb0')
        'scripts/install.mjs' = @('scripts/install.mjs', 'c59f4d7ac888aa84aa039ed4a6fe4dc16863772bcd428f1cd74525f0385c796c')
        'scripts/managed.mjs' = @('scripts/managed.mjs', 'd9476b348c72e3ece3373b9e137c02654e60c8d1a876ead135a34f656b4f2d4c')
        'scripts/transaction.mjs' = @('scripts/transaction.mjs', 'a6c032903393d256496bd3c4b22e3d968180048f0dfd286f23915cdd9d777b94')
        'scripts/check.mjs' = @('scripts/check.mjs', 'f08131de3f30ff1ebb64d36f5560d56312ba598568d8e1a3358bd6b0788b97e2')
        'scripts/runtime.mjs' = @('scripts/runtime.mjs', '48e7004124013dffbaf540884a264399652f2316bdb75391ff8e6e9b8b6f29b7')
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
            $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash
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
