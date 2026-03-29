# Docker Setup Guide

This guide will help you run the entire Workforce Management application using Docker Desktop.

## Prerequisites

1. **Docker Desktop** installed and running
   - Download from: https://www.docker.com/products/docker-desktop/
   - Make sure Docker Desktop is running before proceeding

2. **Verify Docker is running:**
   ```powershell
   docker --version
   docker-compose --version
   ```

## Quick Start

### Step 1: Build and Start All Services

From the project root directory, run:

```powershell
docker-compose up --build
```

This will:
- Build PostgreSQL, backend, and frontend containers
- Start all services
- Automatically run database migrations
- Seed the database with sample data
- Make the application available at `http://localhost:5173`

### Step 2: Access the Application

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3001
- **Health Check**: http://localhost:3001/health
- **PostgreSQL**: localhost:5432

### Step 3: Login

Use these sample credentials:
- **Email**: `john.doe@workforce.com`
- **Password**: `password123`

Or any of the other sample users (all have password `password123`):
- `admin@workforce.com`
- `jane.smith@workforce.com`
- `bob.johnson@workforce.com`
- `alice.williams@workforce.com`

## Docker Commands

### Start Services
```powershell
docker-compose up
```

### Start in Background (Detached Mode)
```powershell
docker-compose up -d
```

### Stop Services
```powershell
docker-compose down
```

### Stop and Remove Volumes (Clean Database)
```powershell
docker-compose down -v
```

### View Logs
```powershell
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f postgres
```

### Rebuild After Code Changes
```powershell
docker-compose up --build
```

### Restart a Specific Service
```powershell
docker-compose restart backend
docker-compose restart frontend
```

## Services Overview

### 1. PostgreSQL Database
- **Container**: `workforce-postgres`
- **Port**: 5432
- **Database**: `workforce`
- **User**: `postgres`
- **Password**: `postgres123`
- **Data Persistence**: Stored in Docker volume `postgres_data`

### 2. Backend API Server
- **Container**: `workforce-backend`
- **Port**: 3001
- **Auto-migrations**: Yes (runs on startup)
- **Auto-seeding**: Yes (if `SEED_DB=true` in docker-compose.yml)
- **Health Check**: http://localhost:3001/health

### 3. Frontend React App
- **Container**: `workforce-frontend`
- **Port**: 5173
- **Hot Reload**: Enabled
- **URL**: http://localhost:5173

## Environment Variables

The Docker setup uses these default values (defined in `docker-compose.yml`):

```yaml
DB_HOST: postgres
DB_PORT: 5432
DB_NAME: workforce
DB_USER: postgres
DB_PASSWORD: postgres123
JWT_SECRET: your-super-secret-jwt-key-change-in-production-min-32-chars
PORT: 3001
SEED_DB: "true"
```

### Customizing Environment Variables

1. Create a `.env` file in the project root (optional)
2. Or modify `docker-compose.yml` directly
3. Rebuild containers: `docker-compose up --build`

## Database Management

### Access PostgreSQL Directly

```powershell
# Connect to PostgreSQL container
docker exec -it workforce-postgres psql -U postgres -d workforce
```

### Run SQL Commands

```powershell
# Execute SQL file
docker exec -i workforce-postgres psql -U postgres -d workforce < server/migrations/001_initial_schema.sql

# Run SQL query
docker exec -it workforce-postgres psql -U postgres -d workforce -c "SELECT COUNT(*) FROM employees;"
```

### Backup Database

```powershell
docker exec workforce-postgres pg_dump -U postgres workforce > backup.sql
```

### Restore Database

```powershell
docker exec -i workforce-postgres psql -U postgres workforce < backup.sql
```

## Troubleshooting

### Port Already in Use

If ports 3001, 5173, or 5432 are already in use:

1. Edit `docker-compose.yml`
2. Change the port mappings:
   ```yaml
   ports:
     - "3002:3001"  # Change host port
   ```
3. Rebuild: `docker-compose up --build`

### Containers Won't Start

1. **Check Docker Desktop is running**
2. **View logs:**
   ```powershell
   docker-compose logs
   ```
3. **Check container status:**
   ```powershell
   docker-compose ps
   ```

### Database Connection Errors

1. **Wait for PostgreSQL to be ready:**
   - The backend waits automatically, but you can check:
   ```powershell
   docker-compose logs postgres
   ```

2. **Verify database exists:**
   ```powershell
   docker exec -it workforce-postgres psql -U postgres -l
   ```

### Frontend Can't Connect to Backend

1. **Check backend is running:**
   ```powershell
   curl http://localhost:3001/health
   ```

2. **Check frontend environment:**
   - In Docker, `VITE_API_URL` should point to `http://localhost:3001/api`
   - This is set in `docker-compose.yml`

### Re-seed Database

To clear and re-seed the database:

```powershell
# Stop containers
docker-compose down

# Remove volumes (this deletes all data)
docker-compose down -v

# Start again (will auto-seed)
docker-compose up --build
```

### View Container Logs

```powershell
# All services
docker-compose logs -f

# Specific service with timestamps
docker-compose logs -f --timestamps backend

# Last 100 lines
docker-compose logs --tail=100 backend
```

## Development Workflow

### Making Code Changes

1. **Frontend changes**: Hot reload is enabled, changes appear automatically
2. **Backend changes**: Rebuild the container:
   ```powershell
   docker-compose up --build backend
   ```

### Running Migrations Manually

```powershell
docker exec -it workforce-backend npm run migrate
```

### Running Seed Script Manually

```powershell
docker exec -it workforce-backend npm run seed
```

## Production Considerations

For production deployment:

1. **Change default passwords** in `docker-compose.yml`
2. **Use strong JWT_SECRET**
3. **Set up proper SSL/TLS**
4. **Use environment-specific configs**
5. **Set up database backups**
6. **Configure resource limits**
7. **Use production builds** (not dev mode)

## Clean Up

### Remove All Containers and Volumes

```powershell
docker-compose down -v
```

### Remove Images

```powershell
docker rmi workforce-frontend workforce-backend
```

### Complete Cleanup

```powershell
# Stop and remove everything
docker-compose down -v

# Remove images
docker image prune -a

# Remove unused volumes
docker volume prune
```

## Next Steps

1. **Access the application**: http://localhost:5173
2. **Login** with sample credentials
3. **Explore** the dashboard, employees, attendance, shifts, leave, and expenses
4. **Customize** the application for your needs

## Additional Resources

- **Docker Documentation**: https://docs.docker.com/
- **Docker Compose Documentation**: https://docs.docker.com/compose/
- **PostgreSQL Docker Image**: https://hub.docker.com/_/postgres
