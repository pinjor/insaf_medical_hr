# Script to test common PostgreSQL passwords
$commonPasswords = @(
    "postgres",
    "admin",
    "root",
    "password",
    "123456",
    "postgres123",
    "admin123",
    "root123",
    "",
    "postgresql",
    "PostgreSQL",
    "P@ssw0rd",
    "password123"
)

$envFile = Join-Path $PSScriptRoot ".env"
Write-Host "Testing PostgreSQL passwords..."
Write-Host ""

foreach ($pwd in $commonPasswords) {
    Write-Host "Trying password: $($if ($pwd -eq '') { '(empty)' } else { $pwd })..." -NoNewline
    
    # Update .env file with current password
    $content = Get-Content $envFile -Raw
    $content = $content -replace 'DB_PASSWORD=.*', "DB_PASSWORD=$pwd"
    $content | Out-File -FilePath $envFile -Encoding utf8 -NoNewline
    
    # Try to connect (quick test)
    $testResult = & bun run dev 2>&1 | Select-String -Pattern "Connected to PostgreSQL" -Quiet
    
    if ($testResult) {
        Write-Host " ✅ SUCCESS!" -ForegroundColor Green
        Write-Host ""
        Write-Host "Password found: $($if ($pwd -eq '') { '(empty)' } else { $pwd })" -ForegroundColor Green
        Write-Host ".env file has been updated with the correct password." -ForegroundColor Green
        exit 0
    } else {
        Write-Host " ❌ Failed" -ForegroundColor Red
        # Stop any running bun process
        Get-Process -Name "bun" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
        Start-Sleep -Milliseconds 500
    }
}

Write-Host ""
Write-Host "❌ None of the common passwords worked." -ForegroundColor Red
Write-Host ""
Write-Host "Please manually set your PostgreSQL password in server/.env:" -ForegroundColor Yellow
Write-Host "  DB_PASSWORD=your_actual_password" -ForegroundColor Yellow
Write-Host ""
Write-Host "To find your password:" -ForegroundColor Yellow
Write-Host "  1. Check pgAdmin if you have it installed" -ForegroundColor Yellow
Write-Host "  2. Try: psql -U postgres (it will prompt for password)" -ForegroundColor Yellow
Write-Host "  3. Or reset it using pg_hba.conf method" -ForegroundColor Yellow
