@echo off
setlocal
cd /d "%~dp0"
if exist "%~dp0.tools\node-v22.23.2-win-x64\node.exe" set "PATH=%~dp0.tools\node-v22.23.2-win-x64;%PATH%"
where npm.cmd >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 22 LTS and reopen this launcher.
  exit /b 1
)
if not exist node_modules (
  call npm.cmd ci
  if errorlevel 1 exit /b 1
)
call npm.cmd run dev
