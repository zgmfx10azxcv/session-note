# Run with Windows PowerShell -NoProfile -File in a dedicated process.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$fixture = Join-Path $env:LOCALAPPDATA ('SN test ' + [guid]::NewGuid().ToString('N').Substring(0,8))
$resources = Join-Path (Get-AppxPackage OpenAI.Codex).InstallLocation 'app\resources'
$testNode = Join-Path $resources 'cua_node\bin\node.exe'
$testCli = Join-Path $resources 'codex.exe'
$env:CODEX_HOME = Join-Path $fixture 'codex'
$env:LOCALAPPDATA = Join-Path $fixture 'local'
$env:THREAD_NOTES_TEST_DIR = Join-Path $env:LOCALAPPDATA 'ThreadNotes'
$env:SESSION_NOTE_DATA = $env:THREAD_NOTES_TEST_DIR
$market = Join-Path $env:LOCALAPPDATA 'Session Note\marketplace'
$version = (Get-Content -Raw (Join-Path $repo 'package.json') | ConvertFrom-Json).version
$origin = 'https://raw.githubusercontent.com/zgmfx10azxcv/session-note/'
$prefix = $origin + 'v' + $version + '/'
$mode = ''
$copy = Join-Path $fixture 'tree'
foreach ($dir in @($env:CODEX_HOME,$env:THREAD_NOTES_TEST_DIR,$copy)) {
    [IO.Directory]::CreateDirectory($dir) | Out-Null
}
$sentinel = Join-Path $env:THREAD_NOTES_TEST_DIR 'keep.txt'
[IO.File]::WriteAllText($sentinel,'keep')
function Invoke-RestMethod {
    [CmdletBinding()]
    param([Parameter(Position=0)][string]$Uri,[switch]$UseBasicParsing)
    if ($Uri -cne ($origin + 'stable/install.ps1')) { throw 'Wrong bootstrap URL' }
    if ($mode -eq 'bootstrap') { throw 'bootstrap' }
    [IO.File]::ReadAllText((Join-Path $repo 'install.ps1'))
}
function Invoke-WebRequest {
    param([string]$Uri,[switch]$UseBasicParsing,[string]$OutFile,[int]$TimeoutSec)
    if (!$Uri.StartsWith($prefix)) { throw 'Wrong tag' }
    $rel = $Uri.Substring($prefix.Length)
    if ($rel -eq 'scripts/windows/run.ps1' -and $mode -eq 'download') { throw 'download' }
    [IO.File]::Copy((Join-Path $repo $rel),$OutFile)
    if ($rel -eq 'scripts/windows/run.ps1' -and $mode -eq 'corrupt') { [IO.File]::AppendAllText($OutFile,'x') }
}
function Read-Command([string]$name) {
    $doc = [IO.File]::ReadAllText((Join-Path $repo $name))
    $match = [regex]::Match($doc,'(?m)^& \(\[scriptblock\]::Create\(.+$')
    if (!$match.Success) { throw 'Missing PowerShell command' }
    $match.Value
}
function Assert-Installed {
    $listing = & $testCli plugin list --marketplace local-thread-notes --json | ConvertFrom-Json
    $entry = $listing.installed | Where-Object pluginId -eq 'thread-notes@local-thread-notes'
    if (!$entry.enabled -or !$entry.installed -or $entry.version -ne $version) { throw 'Registration mismatch' }
    if ([IO.File]::ReadAllText($sentinel) -ne 'keep') { throw 'Data changed' }
    foreach ($pair in (Get-Content -Raw (Join-Path $repo 'scripts/windows/runtime-sha256.json') | ConvertFrom-Json).PSObject.Properties) {
        if ((Get-FileHash -LiteralPath (Join-Path $market $pair.Name)).Hash -ne $pair.Value) { throw $pair.Name }
    }
}
$line = Read-Command 'README.md'
if ($line -cne (Read-Command 'README.zh-TW.md')) { throw 'README mismatch' }
$command = [scriptblock]::Create($line)
& $command
Assert-Installed
& $command
Assert-Installed
foreach ($mode in @('bootstrap','download','corrupt')) {
    $expectedError = if ($mode -eq 'corrupt') { 'Checksum mismatch*' } else { $mode }
    try { & $command; throw 'Failure went undetected' }
    catch { if ($_.Exception.Message -notlike $expectedError) { throw } }
    Assert-Installed
}
$mode = ''
$manifest = Join-Path $market 'plugins/thread-notes/plugin.json'
[IO.File]::WriteAllText($manifest,[IO.File]::ReadAllText($manifest).Replace($version,'0.0.1'))
& $command
Assert-Installed
if (!(Get-ChildItem (Split-Path $market) -Filter 'backup-*' -Directory)) { throw 'Missing backup' }
[IO.File]::Delete((Join-Path $market 'plugins/thread-notes/panel.html'))
& $command
Assert-Installed
Write-Output 'PASS Windows CLI install, repeat, download failures, simulated upgrade, backup, repair'
foreach ($item in @('scripts','src','tests','package.json')) {
    Copy-Item -LiteralPath (Join-Path $repo $item) -Destination $copy -Recurse -Force
}
foreach ($item in @('.agents','LICENSE','plugins')) {
    Copy-Item -LiteralPath (Join-Path $market $item) -Destination $copy -Recurse -Force
}
Copy-Item (Join-Path $repo 'scripts/windows/runtime-sha256.json') (Join-Path $copy 'scripts/runtime-sha256.json') -Force
Set-Location $copy
$savedMarket = Join-Path $fixture 'preserved'
[IO.Directory]::Move($market,$savedMarket)
try {
    $ErrorActionPreference = 'Continue'
    $output = & $testNode (Join-Path $copy 'scripts/install.mjs') --managed 2>&1
} catch { $output = $_.Exception.Message }
finally { $ErrorActionPreference = 'Stop'; [IO.Directory]::Move($savedMarket,$market) }
if (($output -join ' ') -notmatch 'SN-01') { throw "Missing recovery message $output" }
Assert-Installed
& $testNode scripts/check.mjs
if ($LASTEXITCODE) { throw 'Layout check failed' }
& $testNode --test tests/plugin.test.mjs tests/installer.test.mjs
if ($LASTEXITCODE) { throw 'Node test failure' }
& $testCli plugin remove thread-notes@local-thread-notes
if ($LASTEXITCODE) { throw 'Removal failed' }
& $testCli plugin marketplace remove local-thread-notes
if ($LASTEXITCODE -or [IO.File]::ReadAllText($sentinel) -ne 'keep') { throw 'Removal damaged data' }
Write-Output 'PASS Windows isolated removal'
