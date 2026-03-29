# Fix .env file - Add missing VITE_API_URL and CORS configuration

Write-Host "🔧 Fixing .env file configuration..." -ForegroundColor Cyan

$envContent = @"
# Frontend API URL (REQUIRED for frontend to connect to backend)
VITE_API_URL=http://localhost:3001/api

# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Secret (MUST be changed in production!)
# Generate a strong random string (minimum 32 characters):
# node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars

# Server Configuration
PORT=3001
NODE_ENV=development

# CORS Configuration (comma-separated list of allowed origins)
# Frontend URLs - add both ports for development
ALLOWED_ORIGINS=http://localhost:8080,http://localhost:5173
FRONTEND_URL=http://localhost:8080

# Database Seeding (set to "true" to auto-seed on startup)
# WARNING: Only use in development, never in production!
SEED_DB=false

# Wait for database to be ready (useful in Docker)
WAIT_FOR_DB=true

# Docker Configuration
DOCKER=false

# Legacy Supabase Configuration (can be removed if not using Supabase)
VITE_SUPABASE_PROJECT_ID="cnxudsujntuyzpuktnqi"
VITE_SUPABASE_PUBLISHABLE_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNueHVkc3VqbnR1eXpwdWt0bnFpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjkzMTU2NDYsImV4cCI6MjA4NDg5MTY0Nn0.Th_MgivFThACiPkOmYgsAuX5NGQDBa0byPkptS2Cr7c"
VITE_SUPABASE_URL="https://cnxudsujntuyzpuktnqi.supabase.co"
"@

# Backup existing .env if it exists
if (Test-Path .env) {
    $backupName = ".env.backup.$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item .env $backupName
    Write-Host "✅ Backed up existing .env to $backupName" -ForegroundColor Green
}

# Write new .env file
$envContent | Out-File -FilePath .env -Encoding utf8 -NoNewline

Write-Host "✅ .env file updated successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "📋 Next steps:" -ForegroundColor Yellow
Write-Host "1. Update DB_PASSWORD with your actual PostgreSQL password" -ForegroundColor White
Write-Host "2. Update JWT_SECRET with a strong random string (32+ characters)" -ForegroundColor White
Write-Host "3. Restart your frontend dev server: npm run dev" -ForegroundColor White
Write-Host "4. Restart your backend server: npm run dev:server" -ForegroundColor White
Write-Host ""
Write-Host "🌐 Frontend URL: http://localhost:8080" -ForegroundColor Cyan
Write-Host "🔌 Backend URL: http://localhost:3001/api" -ForegroundColor Cyan
