@echo off
cd /d "%~dp0.."
node "%~dp0serve-userscripts.mjs" >> "%~dp0serve-userscripts.log" 2>&1
