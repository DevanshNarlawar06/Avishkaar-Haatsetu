@echo off
rem One click: start the HaatSetu backend on this PC and open the status page.
rem The deployed site (https://haathsetu.vercel.app) talks to it on localhost:8000.
rem Close this window to stop the backend.

title HaatSetu backend
cd /d "%~dp0api"

set SITE=https://haathsetu.vercel.app
set PORT=8000

if not exist ".venv\Scripts\python.exe" (
  echo First run: creating the Python environment. This takes a few minutes.
  py -3.12 -m venv .venv || python -m venv .venv || goto :fail
  ".venv\Scripts\python.exe" -m pip install --upgrade pip
  ".venv\Scripts\python.exe" -m pip install -e . || goto :fail
)

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if not errorlevel 1 (
  echo Something is already running on port %PORT%. Opening the status page.
  start "" "%SITE%/status"
  timeout /t 5 >nul
  exit /b 0
)

rem Open the status page once the server has had a moment to start.
start "" /min cmd /c "timeout /t 8 >nul & start "" "%SITE%/status""

echo Starting the backend on http://localhost:%PORT%  (API docs: http://localhost:%PORT%/docs)
echo Status page: %SITE%/status
echo.
".venv\Scripts\python.exe" scripts\dev_local.py --port %PORT% --web %SITE%
echo.
echo The backend stopped.
pause
exit /b 0

:fail
echo.
echo Setup failed. Check that Python 3.12 is installed.
pause
exit /b 1
