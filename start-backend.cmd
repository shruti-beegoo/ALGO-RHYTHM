@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  call setup-backend.cmd
  if errorlevel 1 exit /b 1
)
if not exist backend\.env copy backend\.env.example backend\.env >nul
".venv\Scripts\python.exe" -m uvicorn backend.app.main:create_app --factory --host 127.0.0.1 --port 8000

