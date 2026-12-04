@echo off
cd /d "%~dp0"

netstat -ano | findstr ":8765 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
    start "" "http://localhost:8765/"
    exit /b 0
)

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python was not found in PATH.
    echo Please install Python 3 and try again.
    pause
    exit /b 1
)

start "AquaWealth 3D Server" /min python -m http.server 8765
timeout /t 1 /nobreak >nul
start "" "http://localhost:8765/"
exit /b 0
