@echo off
cd /d "%~dp0"
where php >nul 2>nul
if errorlevel 1 (
    echo PHP nao encontrado. Instale com: winget install PHP.PHP.NTS.8.4
    pause
    exit /b 1
)
start "" cmd /c "timeout /t 2 /nobreak >nul & start http://localhost:8000"
php -S localhost:8000 -t public
