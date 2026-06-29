@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
echo Starting SAM Local Studio for LAN access...
echo Keep this window open while using the app.
echo.
.venv\Scripts\python.exe -m uvicorn backend.app:app --host 0.0.0.0 --port 8000
endlocal
