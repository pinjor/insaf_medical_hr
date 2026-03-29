@echo off
echo ========================================
echo PostgreSQL Password Reset Script
echo ========================================
echo.

echo Step 1: Stopping PostgreSQL service...
net stop postgresql-x64-14
if %errorlevel% neq 0 (
    echo ERROR: Could not stop PostgreSQL. Run this as Administrator!
    pause
    exit /b 1
)

echo.
echo Step 2: Please manually edit pg_hba.conf:
echo Location: C:\Program Files\PostgreSQL\14\data\pg_hba.conf
echo.
echo Find this line:
echo   host    all             all             127.0.0.1/32            md5
echo.
echo Change 'md5' to 'trust':
echo   host    all             all             127.0.0.1/32            trust
echo.
echo Press any key after you've made the change...
pause >nul

echo.
echo Step 3: Starting PostgreSQL...
net start postgresql-x64-14

echo.
echo Step 4: Connecting to PostgreSQL...
"C:\Program Files\PostgreSQL\14\bin\psql.exe" -U postgres -c "ALTER USER postgres PASSWORD 'mobileapp123';"

if %errorlevel% equ 0 (
    echo.
    echo SUCCESS! Password set to: mobileapp123
    echo.
    echo Step 5: Now change pg_hba.conf back to 'md5'
    echo Press any key after you've changed it back...
    pause >nul
    
    echo.
    echo Restarting PostgreSQL...
    net stop postgresql-x64-14
    net start postgresql-x64-14
    
    echo.
    echo ========================================
    echo Password reset complete!
    echo Update server/.env with: DB_PASSWORD=mobileapp123
    echo ========================================
) else (
    echo.
    echo ERROR: Could not set password. Please try manually.
)

pause
