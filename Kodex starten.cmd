@echo off
rem Starts Kodex on this computer and opens it in the browser.
cd /d "%~dp0"
set "NODE=node"
where node >nul 2>nul
if not errorlevel 1 goto run
rem A window opened before Node.js was installed does not know its folder yet.
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" goto run
echo Node.js wurde nicht gefunden. Installiere es von https://nodejs.org und starte diese Datei noch einmal.
pause
exit /b 1
:run
"%NODE%" server\kodex-server.mjs --open
pause
