$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
& .\start-local.cmd
exit $LASTEXITCODE

