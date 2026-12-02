@echo off
rem Serves MameCraft on http://localhost:8080 (needs PHP). Browsers block loading ROMs and cores from file://, so use this for local play.
cd /d "%~dp0"
start "" http://localhost:8080/index.html
php -S localhost:8080
