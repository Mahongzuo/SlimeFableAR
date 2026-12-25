@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 with npm, then run this file again.
  goto failed
)
if not exist "dist\index.html" (
  echo First launch: installing dependencies and preparing local models...
  call npm ci
  if errorlevel 1 goto failed
  call npm run build
  if errorlevel 1 goto failed
)
set PORT=5273
start "" "http://127.0.0.1:5273/"
node tools\serve.mjs
if errorlevel 1 goto failed
exit /b 0

:failed
pause
exit /b 1
