@echo off
cd /d "%~dp0app"
powershell -NoProfile -WindowStyle Hidden -Command "Start-Process node -ArgumentList 'server.js' -WorkingDirectory '%~dp0app' -WindowStyle Hidden"
timeout /t 2 /nobreak >nul
start "" http://localhost:3000
exit
