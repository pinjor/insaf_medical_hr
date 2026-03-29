# Docker Quick Start Guide

Get your Workforce Management application running in 3 steps!

## Prerequisites

✅ **Docker Desktop** must be installed and running
- Download: https://www.docker.com/products/docker-desktop/
- Make sure Docker Desktop is running (check system tray)

## Step 1: Start Everything

Open PowerShell in the project directory and run:

```powershell
docker-compose up --build
```

This will:
- ✅ Download PostgreSQL image
- ✅ Build backend and frontend containers
- ✅ Start all services
- ✅ Run database migrations automatically
- ✅ Seed database with sample data

**First time will take 2-5 minutes** (downloading images and building)

## Step 2: Access the Application

Once you see:
```
✅ PostgreSQL is ready!
🚀 Server running on http://0.0.0.0:3001
VITE v5.x.x  ready in xxx ms
```

Open your browser:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001/health

## Step 3: Login

Use these sample credentials:
- **Email**: `john.doe@workforce.com`
- **Password**: `password123`

Or any of these users (all have password `password123`):
- `admin@workforce.com` - Admin
- `jane.smith@workforce.com` - Marketing Manager
- `bob.johnson@workforce.com` - Sales Executive
- `alice.williams@workforce.com` - HR Manager

## Common Commands

### Stop Services
```powershell
docker-compose down
```

### View Logs
```powershell
docker-compose logs -f
```

### Restart Services
```powershell
docker-compose restart
```

### Clean Start (Remove All Data)
```powershell
docker-compose down -v
docker-compose up --build
```

## Troubleshooting

### Port Already in Use
If ports 3001, 5173, or 5432 are busy:
1. Stop other services using those ports
2. Or edit `docker-compose.yml` to use different ports

### Docker Desktop Not Running
- Make sure Docker Desktop is running
- Check system tray for Docker icon
- Restart Docker Desktop if needed

### Containers Won't Start
```powershell
# Check logs
docker-compose logs

# Check container status
docker-compose ps
```

## What's Included

The Docker setup includes:
- ✅ **PostgreSQL 15** - Database with persistent storage
- ✅ **Backend API** - Express.js server with auto-migrations
- ✅ **Frontend** - React app with hot reload
- ✅ **Sample Data** - 4 employees, shifts, attendance, leave, expenses

## Next Steps

1. Explore the dashboard
2. View employee profiles
3. Check attendance records
4. Manage shifts
5. Review leave requests
6. Submit expense claims

For detailed Docker documentation, see [DOCKER_SETUP.md](./DOCKER_SETUP.md)
