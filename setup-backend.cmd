@echo off
setlocal
cd /d "%~dp0"
if not exist ".venv\Scripts\python.exe" (
  if exist "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe" -m venv .venv
  ) else (
    py -3 -m venv .venv
  )
  if errorlevel 1 (
    echo Install Python 3.13 from https://www.python.org/downloads/ and run setup-backend.cmd again.
    exit /b 1
  )
)
".venv\Scripts\python.exe" -m pip install -r backend\requirements.lock.txt
if errorlevel 1 exit /b 1
if not exist backend\data mkdir backend\data
if not exist backend\.env copy backend\.env.example backend\.env >nul
echo.
echo Backend ready. Add your Gemini key to backend\.env, then run start-local.cmd.
echo SQLite is created automatically. No database account is needed.

