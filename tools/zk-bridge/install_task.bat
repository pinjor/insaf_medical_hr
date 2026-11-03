@echo off
REM Run as Administrator. Installs pyzk and a Windows scheduled task that runs the bridge every minute.
cd /d "%~dp0"
set PY=
REM Prefer the real interpreter path (avoids the Microsoft Store "python" shortcut).
for /f "delims=" %%P in ('py -3 -c "import sys;print(sys.executable)" 2^>nul') do set PY=%%P
if not defined PY for /f "delims=" %%P in ('python -c "import sys;print(sys.executable)" 2^>nul') do set PY=%%P
if not defined PY (
  echo Python not found. Install Python 3 from python.org ^(tick "Add python.exe to PATH" and "Install for all users"^).
  pause & exit /b 1
)
echo %PY% | find /i "WindowsApps" >nul && (
  echo Found only the Microsoft Store shortcut. Install Python 3 from python.org for all users, then run this again.
  pause & exit /b 1
)
echo Using %PY%
"%PY%" -m pip install --upgrade pyzk || (echo pip install failed & pause & exit /b 1)
schtasks /Create /F /TN "Insaf HR ZK Bridge" /SC MINUTE /MO 1 /RU SYSTEM /RL HIGHEST ^
  /TR "\"%PY%\" \"%~dp0zk_bridge.py\""
if errorlevel 1 (echo Could not create the task & pause & exit /b 1)
REM Allow running on battery (laptops), start missed runs, never let a stuck run block later ones.
powershell -NoProfile -Command "$s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 10); Set-ScheduledTask -TaskName 'Insaf HR ZK Bridge' -Settings $s | Out-Null"
echo.
echo Done. The bridge now runs every minute, also when nobody is logged in.
echo Log file: %~dp0bridge.log
pause
