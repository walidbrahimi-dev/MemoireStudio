@echo off
setlocal
title MEMOIRE STUDIO
color 0B

cd /d "%~dp0"

cls
echo.
echo  ==========================================
echo.
echo              MEMOIRE STUDIO
echo.
echo          Local Application Launcher
echo.
echo  ==========================================
echo.

:: Check Node.js
where node.exe >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Node.js is not installed.
    pause
    exit /b 1
)

echo [OK] Node.js detected.

:: Check project
if not exist "package.json" (
    echo [ERROR] Project files not found.
    pause
    exit /b 1
)

:: Install dependencies if missing
if not exist "node_modules" (
    echo.
    echo [SETUP] Installing dependencies...
    call npm install
    if errorlevel 1 (
        echo [ERROR] Installation failed.
        pause
        exit /b 1
    )
)

echo.
echo [START] Launching Memoire Studio...
echo [INFO] Address: http://127.0.0.1:5173
echo.
echo [INFO] Keep this window open while using the app.
echo [INFO] Press CTRL+C to stop the server.
echo.
echo  ==========================================
echo.

:: Start Vite and open browser automatically
call npm run dev -- --open

echo.
echo [INFO] Server stopped.
pause