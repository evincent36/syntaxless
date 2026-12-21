@echo off
rem Starts Kimeru-MarkDown and opens it in its own Edge window.
rem Double-click this file, or a desktop shortcut to it.
rem It builds the app and serves the build (vite preview) in a minimised window: close that
rem window to stop it. A build, not the dev server, so the open editor doesn't reload while
rem the app's code is being changed, and Vite's one-dev-server lock leaves the e2e tests free
rem to start theirs. Code changes show at the next launch.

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

echo Building Kimeru-MarkDown...
call npx vite build --logLevel error
if not errorlevel 1 goto serve
if not exist "dist\index.html" goto fail
echo The build failed, so the last good build will open instead.
ping -n 4 127.0.0.1 >nul

:serve
start "Kimeru-MarkDown server" /min cmd /c "npx vite preview --port %PORT% --strictPort"
set /a TRIES=0

:wait
ping -n 2 127.0.0.1 >nul
netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 goto open
set /a TRIES+=1
if %TRIES% lss 30 goto wait
echo Kimeru-MarkDown did not start within 30 seconds. See the "Kimeru-MarkDown server" window.
goto fail

:open
start "" msedge --app=%URL%
exit /b 0

:fail
pause
exit /b 1
