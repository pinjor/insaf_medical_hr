# SCP + remote Docker deploy for Insaf production
# Usage (from repo root in PowerShell):
#   .\scripts\scp-deploy.ps1
#   .\scripts\scp-deploy.ps1 -SshHost 84.247.147.198 -SshUser root

param(
    [string]$SshHost = "84.247.147.198",
    [string]$SshUser = "root",
    [string]$RemotePath = "/opt/insaf",
    [string]$ApiUrl = "https://84.247.147.198:8443/api"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")

Write-Host "==> Build frontend (VITE_API_URL=$ApiUrl)" -ForegroundColor Cyan
Push-Location $RepoRoot
$env:VITE_API_URL = $ApiUrl
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "Frontend build failed" }

Write-Host "==> Build backend" -ForegroundColor Cyan
Push-Location (Join-Path $RepoRoot "server")
npm run build
if ($LASTEXITCODE -ne 0) { Pop-Location; Pop-Location; throw "Backend build failed" }
Pop-Location
Pop-Location

$Archive = Join-Path $env:TEMP "insaf-deploy-$(Get-Date -Format 'yyyyMMdd-HHmmss').tar.gz"
Write-Host "==> Pack archive: $Archive" -ForegroundColor Cyan
Push-Location $RepoRoot
& tar -czf $Archive `
    --exclude=node_modules `
    --exclude=server/node_modules `
    --exclude=.git `
    --exclude=.env `
    --exclude=mobile_app `
    dist server package.json package-lock.json `
    Dockerfile.backend Dockerfile.frontend docker-compose.yml `
    scripts/deploy-insaf-production.sh scripts/scp-deploy-remote.sh
if ($LASTEXITCODE -ne 0) { Pop-Location; throw "tar failed" }
Pop-Location

$Remote = "${SshUser}@${SshHost}"
$ScpTarget = "${Remote}:${RemotePath}/deploy.tar.gz"
Write-Host "==> SCP to $ScpTarget" -ForegroundColor Cyan
scp $Archive $ScpTarget
if ($LASTEXITCODE -ne 0) { throw "scp failed - check SSH key or password" }

Write-Host "==> Run remote deploy" -ForegroundColor Cyan
$remoteCmd = "cd $RemotePath; bash scripts/scp-deploy-remote.sh"
ssh $Remote $remoteCmd
if ($LASTEXITCODE -ne 0) { throw "remote deploy failed" }

Write-Host ""
Write-Host "Deploy finished: https://84.247.147.198:8443" -ForegroundColor Green
Write-Host "Check Payroll Monthly Bonuses and Attendance All Attendance" -ForegroundColor Green
