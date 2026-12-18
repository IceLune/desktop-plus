@echo off
setlocal
cd /d "%~dp0"
if not exist "node_modules\electron\dist\electron.exe" (
  echo Install Node.js and Git, then run npm ci in this repository.
  pause
  exit /b 1
)
start "" "node_modules\electron\dist\electron.exe" "tools\maintenance\main.cjs"
