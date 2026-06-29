@echo off
setlocal
set "ROOT=%~dp0.."
cd /d "%ROOT%"
if not exist "runtime\logs" mkdir "runtime\logs"
set PATH=
start "SAM Local Studio" /min cmd /c ".venv\Scripts\python.exe -m uvicorn backend.app:app --host 127.0.0.1 --port 8000 > runtime\logs\server.out.log 2> runtime\logs\server.err.log"
endlocal
