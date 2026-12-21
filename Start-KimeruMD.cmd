@echo off
rem Starts KimeruMD and opens it in its own Edge window.
rem Double-click this file, or a desktop shortcut to it.
rem The Vite server runs in a minimised window: close that window to stop it.

setlocal
set "PORT=5173"
set "URL=http://localhost:%PORT%"
cd /d "%~dp0KimeruMD-WebApp"

if exist "node_modules" goto check
echo Installing dependencies, first run only...
call npm install
if errorlevel 1 goto fail

:check
rem Start the server only if it isn't running already.
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 goto open

start "KimeruMD server" /min cmd /c "npm run dev -- --port %PORT% --strictPort"
set /a TRIES=0

:wait
ping -n 2 127.0.0.1 >nul
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 goto open
set /a TRIES+=1
if %TRIES% lss 30 goto wait
echo KimeruMD did not start within 30 seconds. See the "KimeruMD server" window.
goto fail

:open
start "" msedge --app=%URL%
exit /b 0

:fail
pause
exit /b 1
