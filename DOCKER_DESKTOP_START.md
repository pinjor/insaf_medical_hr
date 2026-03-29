# 🐳 Docker Desktop Startup Guide

## Error: `unable to get image` or `The system cannot find the file specified`

This error means **Docker Desktop is not running**.

## Solution: Start Docker Desktop

### Method 1: Start from Windows Start Menu
1. Press `Windows Key`
2. Type "Docker Desktop"
3. Click on "Docker Desktop" app
4. Wait for Docker Desktop to fully start (you'll see a whale icon in system tray)

### Method 2: Start from Command Line
```powershell
# Start Docker Desktop
Start-Process "C:\Program Files\Docker\Docker\Docker Desktop.exe"
```

### Method 3: Check if Docker Desktop is Installed
```powershell
# Check if Docker Desktop exists
Test-Path "C:\Program Files\Docker\Docker\Docker Desktop.exe"
```

## Verify Docker is Running

After starting Docker Desktop, wait 30-60 seconds for it to fully initialize, then test:

```powershell
# Test Docker
docker ps

# Should return (empty list is OK):
# CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES
```

If you get an error, Docker Desktop is still starting. Wait a bit longer.

## Start PostgreSQL Container

Once Docker Desktop is running:

```powershell
cd F:\workflow-spark
docker-compose up -d postgres
```

## Check Container Status

```powershell
# Check if PostgreSQL is running
docker ps

# Should show:
# CONTAINER ID   IMAGE                STATUS
# ...            postgres:15-alpine   Up ...
```

## Alternative: Run Backend Without Docker

If you can't start Docker Desktop, you can run the backend with a local PostgreSQL or skip Docker for now:

### Option 1: Use Local PostgreSQL
If you have PostgreSQL installed locally, update `.env`:
```env
DB_HOST=localhost
DB_PORT=5432  # Default PostgreSQL port
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_local_password
```

### Option 2: Start Backend Only (Without Database)
The backend will fail to connect, but you can at least see if the server starts:
```powershell
bun run dev:server
```

## Troubleshooting

### Docker Desktop Won't Start
1. **Check if Hyper-V is enabled** (required for Docker Desktop on Windows)
2. **Restart your computer** - Sometimes Docker Desktop needs a fresh start
3. **Check Windows Services** - Ensure Docker Desktop service is running
4. **Reinstall Docker Desktop** - If all else fails

### Check Docker Desktop Status
Look for the Docker whale icon in your system tray (bottom right):
- 🐳 **Green/Active**: Docker is running
- ⚠️ **Yellow**: Docker is starting
- ❌ **Red/Gray**: Docker is stopped or has an error

### Verify Docker Engine
```powershell
docker info
# Should show Docker system information, not an error
```

## Quick Checklist

- [ ] Docker Desktop is installed
- [ ] Docker Desktop is started (whale icon in system tray)
- [ ] `docker ps` command works
- [ ] PostgreSQL container can be started: `docker-compose up -d postgres`
- [ ] Backend can connect: `bun run dev:server`
