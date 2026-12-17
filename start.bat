@echo off
title Math 12 website
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed. Download the LTS version from https://nodejs.org and run this file again.
  echo  May chua cai Node.js. Hay tai ban LTS tai https://nodejs.org roi chay lai tep nay.
  echo.
  start https://nodejs.org
  pause
  exit /b
)
start "" http://localhost:3000
node server.js
pause
