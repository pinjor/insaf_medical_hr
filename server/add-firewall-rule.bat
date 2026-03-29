@echo off
echo ========================================
echo Adding Firewall Rule for Port 3001
echo ========================================
echo.
echo This script will allow incoming connections on port 3001
echo so your mobile app can connect to the server.
echo.
echo NOTE: You must run this as Administrator!
echo.
pause

echo.
echo Adding firewall rule...
netsh advfirewall firewall add rule name="Node.js Server Port 3001" dir=in action=allow protocol=TCP localport=3001

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo SUCCESS! Firewall rule added.
    echo ========================================
    echo.
    echo Port 3001 is now open for incoming connections.
    echo Try logging in from your mobile app now!
    echo.
) else (
    echo.
    echo ========================================
    echo ERROR: Could not add firewall rule.
    echo ========================================
    echo.
    echo Make sure you're running this as Administrator!
    echo Right-click the file and select "Run as Administrator"
    echo.
)

pause
