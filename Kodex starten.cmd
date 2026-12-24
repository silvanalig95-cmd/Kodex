@echo off
rem Starts Kodex on this computer and opens it in the browser.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js wurde nicht gefunden. Installiere es von https://nodejs.org und starte diese Datei noch einmal.
  pause
  exit /b 1
)
node server\kodex-server.mjs --open
pause
