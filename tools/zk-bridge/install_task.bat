@echo off
REM Run as Administrator. Installs pyzk and a Windows scheduled task that runs the bridge every minute.
cd /d "%~dp0"
for /f "delims=" %%P in ('where python') do (set PY=%%P& goto :found)
echo Python not found. Install Python 3 from python.org (tick "Add python.exe to PATH" and "Install for all users").
pause & exit /b 1
:found
echo Using %PY%
"%PY%" -m pip install --upgrade pyzk || (echo pip install failed & pause & exit /b 1)
schtasks /Create /F /TN "Insaf HR ZK Bridge" /SC MINUTE /MO 1 /RU SYSTEM /RL HIGHEST ^
  /TR "\"%PY%\" \"%~dp0zk_bridge.py\""
if errorlevel 1 (echo Could not create the task & pause & exit /b 1)
echo.
echo Done. The bridge now runs every minute, also when nobody is logged in.
echo Log file: %~dp0bridge.log
pause
