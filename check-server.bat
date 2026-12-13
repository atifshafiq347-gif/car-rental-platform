@echo off
setlocal
cd /d "%~dp0"
node backend\scripts\server-manager.mjs status %*
endlocal
