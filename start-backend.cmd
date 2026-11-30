@echo off
setlocal
title Zhitan Backend - http://127.0.0.1:3000
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto :no_node

echo.
echo   Zhitan backend  /  知探后端
echo   ---------------------------------------------------
echo   http://127.0.0.1:3000
echo.
echo   Keep this window OPEN while using the extension.
echo   Closing it stops the backend and the extension will
echo   fall back to sample data (Zhihu + web facts offline).
echo.
echo   Press Ctrl+C to stop.
echo.

node backend\server.js
set "CODE=%errorlevel%"

echo.
echo   Backend exited with code %CODE%.
echo   EADDRINUSE means another copy is already running -
echo   just keep using that one instead of starting a second.
echo.
pause
exit /b %CODE%

:no_node
echo.
echo   [ERROR] Node.js was not found in PATH.
echo   Install Node.js 22 or newer, then run this file again:
echo   https://nodejs.org
echo.
pause
exit /b 1
