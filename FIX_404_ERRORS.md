# Fixing 404 Errors on API Routes

You're getting 404 errors because the backend server is either:
1. Not running
2. Needs to be restarted to pick up route changes
3. Running but routes aren't properly registered

## Quick Fix

### If using Docker:

```powershell
# Check if containers are running
docker-compose ps

# Restart backend container
docker-compose restart backend

# Or restart all containers
docker-compose restart

# Check backend logs
docker-compose logs backend
```

### If running locally:

```powershell
# Make sure backend is running
# In a separate terminal, run:
npm run dev:server

# Or if using Docker Desktop, restart the backend service
```

## Verify Backend is Running

1. **Check if backend is accessible:**
   - Open browser: `http://localhost:3001/health`
   - Should return: `{"status":"ok","database":"connected"}`

2. **Check backend logs:**
   ```powershell
   docker-compose logs -f backend
   ```
   
   You should see:
   - "🚀 Server running on http://0.0.0.0:3001"
   - "Running database migrations..."
   - Routes being registered

## Common Issues

### Issue 1: Backend Container Not Running
**Solution:**
```powershell
docker-compose up -d backend
```

### Issue 2: Routes Not Registered
**Solution:** Restart backend to reload routes:
```powershell
docker-compose restart backend
```

### Issue 3: Database Connection Failed
**Solution:** Check database is running:
```powershell
docker-compose ps postgres
docker-compose logs postgres
```

### Issue 4: Port Already in Use
**Solution:** Check what's using port 3001:
```powershell
netstat -ano | findstr :3001
```

## Test Routes Manually

After restarting, test these endpoints:

1. **Health Check:**
   - `http://localhost:3001/health`

2. **Auth Me (requires valid token):**
   - `http://localhost:3001/api/auth/me`
   - Headers: `Authorization: Bearer <your-token>`

3. **Employees:**
   - `http://localhost:3001/api/employees`
   - Headers: `Authorization: Bearer <your-token>`

## Full Reset (if nothing works)

```powershell
# Stop everything
docker-compose down

# Remove volumes (clears database)
docker-compose down -v

# Rebuild and start
docker-compose up -d --build

# Check logs
docker-compose logs -f
```
