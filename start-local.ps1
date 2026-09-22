$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$bundledNode = Join-Path $PSScriptRoot '.tools/node-v22.23.2-win-x64'
if (Test-Path "$bundledNode/node.exe") { $env:Path = "$bundledNode;$env:Path" }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Install Node.js 22 LTS, reopen PowerShell, and run this script again.' }
if (-not (Test-Path node_modules)) { & npm.cmd install; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } }
& npm.cmd run dev
