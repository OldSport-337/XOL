@echo off
cls
cd /d "%~dp0app"

rem Definicja kolorow
for /f %%a in ('echo prompt $E ^| cmd') do set "ESC=%%a"
set "GREEN=%ESC%[92m"
set "CYAN=%ESC%[96m"
set "YELLOW=%ESC%[93m"
set "RED=%ESC%[91m"
set "WHITE=%ESC%[97m"
set "RESET=%ESC%[0m"

set "PROFILE=%TEMP%\strona_profile"

echo %YELLOW%Uruchamianie serwera...%RESET%
start "" /b node server.js

timeout /t 2 /nobreak >nul
start "" msedge --user-data-dir="%PROFILE%" --no-first-run --app=http://localhost:3000
rem Usuwanie outputu consoli
cls
echo.
echo %GREEN%============================================%RESET%
echo %GREEN%  Strona dziala: %CYAN%http://localhost:3000%RESET%
echo %WHITE%  Nacisnij %YELLOW%DOWOLNY KLAWISZ%WHITE%, aby ja wylaczyc%RESET%
echo %GREEN%============================================%RESET%
echo.
pause >nul

echo %RED%Wylaczanie strony i serwera...%RESET%
powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*strona_profile*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000 " ^| findstr "LISTENING"') do taskkill /f /pid %%a >nul 2>&1
exit