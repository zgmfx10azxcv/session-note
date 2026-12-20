# The MCP host uses Windows PowerShell. Keep stdout for JSON-RPC.
$ErrorActionPreference = 'Stop'
$package = Get-AppxPackage -Name OpenAI.Codex | Select-Object -First 1
if (-not $package) { throw 'Install or update ChatGPT for Windows.' }
$resources = Join-Path $package.InstallLocation 'app\resources'
$node = Join-Path $resources 'cua_node\bin\node.exe'
$env:SESSION_NOTE_CODEX = Join-Path $resources 'codex.exe'
$env:SESSION_NOTE_DATA = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'ThreadNotes'
# The automated checks use a separate, disposable directory.
if ($env:THREAD_NOTES_TEST_DIR) { $env:SESSION_NOTE_DATA = $env:THREAD_NOTES_TEST_DIR }
$folder = [IO.Directory]::CreateDirectory($env:SESSION_NOTE_DATA)
if ($folder.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Unexpected notes folder redirection.' }
$owner = $folder.GetAccessControl().GetOwner([Security.Principal.SecurityIdentifier])
if ($owner.Value -ne [Security.Principal.WindowsIdentity]::GetCurrent().User.Value) { throw 'Unexpected notes owner.' }
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
& $node (Join-Path $PSScriptRoot 'server.cjs')
exit $LASTEXITCODE
