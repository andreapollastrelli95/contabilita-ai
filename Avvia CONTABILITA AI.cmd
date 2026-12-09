@echo off
cd /d "%~dp0"
echo Apri http://127.0.0.1:3211 dopo l'avvio. Lascia aperta questa finestra durante l'uso.
call npm.cmd run personal
if errorlevel 1 pause
