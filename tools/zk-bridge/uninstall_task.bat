@echo off
REM Run as Administrator. Removes the scheduled task (punches stay on the device).
schtasks /Delete /F /TN "Insaf HR ZK Bridge"
pause
