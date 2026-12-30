@echo off
cd /d "%~dp0"
set "NODE=node"
if not exist "%NODE%" set "NODE=node"
"%NODE%" pc\production.js
if errorlevel 1 pause

