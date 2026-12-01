@echo off
rem The weekly learning run with a progress window in the browser (tools/weekly.js). Double-click to start.
cd /d "%~dp0"
node tools\weekly.js %*
if errorlevel 1 pause
