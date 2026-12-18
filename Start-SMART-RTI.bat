@echo off
setlocal EnableExtensions
title SMART RTI - Launcher
color 0B

cd /d "%~dp0"

echo ========================================================
echo   SMART RTI - AI-Powered RTI Application Assistant
echo ========================================================
echo.

:: 1. Verify Node.js is installed
where node >nul 2>&1
if errorlevel 1 (
    color 0C
    echo [ERROR] Node.js is not installed or not in PATH.
    echo Please install Node.js LTS from https://nodejs.org/ and try again.
    echo.
    pause
    exit /b 1
)

:: 2. Install backend dependencies if missing
if not exist "server\node_modules\" (
    echo [1/4] Installing backend dependencies...
    call npm install --prefix server --no-audit --no-fund
    if errorlevel 1 (
        color 0C
        echo [ERROR] Failed to install backend dependencies.
        pause
        exit /b 1
    )
) else (
    echo [1/4] Backend dependencies ready.
)

:: 3. Install frontend dependencies if missing
if not exist "client\node_modules\" (
    echo [2/4] Installing frontend dependencies...
    call npm install --prefix client --no-audit --no-fund
    if errorlevel 1 (
        color 0C
        echo [ERROR] Failed to install frontend dependencies.
        pause
        exit /b 1
    )
) else (
    echo [2/4] Frontend dependencies ready.
)

:: 4. Build frontend if dist is missing
if not exist "client\dist\index.html" (
    echo [3/4] Building React frontend...
    call npm run build
    if errorlevel 1 (
        color 0C
        echo [ERROR] Frontend build failed.
        pause
        exit /b 1
    )
) else (
    echo [3/4] Frontend build ready.
)

:: 5. Check if SMART RTI is already running on port 5000
powershell -NoProfile -Command "try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5000/api/health' -TimeoutSec 2; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }" >nul 2>&1
if not errorlevel 1 (
    echo [4/4] SMART RTI is already running! Opening browser...
    start "" "http://localhost:5000"
    echo.
    echo Opened http://localhost:5000 in your default browser.
    timeout /t 3 /nobreak >nul
    exit /b 0
)

:: 6. Launch browser automatically once the server responds, then run server in this window
echo [4/4] Starting SMART RTI server on http://localhost:5000 ...
echo.
echo   Demo Citizen: citizen@smartrti.demo  /  Citizen@123
echo   Demo Admin:   admin@smartrti.demo    /  Admin@123
echo.
echo   Keep this window open while using SMART RTI.
echo   Press Ctrl+C or close this window to stop the server.
echo ========================================================
echo.

start "" /b powershell -NoProfile -WindowStyle Hidden -Command "for ($i=0; $i -lt 30; $i++) { Start-Sleep -Milliseconds 500; try { $r = Invoke-WebRequest -UseBasicParsing -Uri 'http://localhost:5000/api/health' -TimeoutSec 1; if ($r.StatusCode -eq 200) { Start-Process 'http://localhost:5000'; break } } catch {} }"

call npm start

echo.
echo Server stopped.
pause
