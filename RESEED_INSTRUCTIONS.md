# How to Reseed Database with Bangladeshi Names

Since you're using Docker, here are the easiest ways to reseed your database:

## Method 1: Restart Docker Containers (Easiest)

The seed script now **always clears old data** before seeding. Just restart your containers:

```powershell
# Stop all containers
docker-compose down

# Remove the database volume (this clears all data)
docker-compose down -v

# Start containers again (will auto-seed with Bangladeshi names)
docker-compose up -d
```

This will:
1. Clear all existing data
2. Run migrations
3. Seed with Bangladeshi names (because SEED_DB=true in docker-compose.yml)

## Method 2: Run Seed Inside Docker Container

If containers are already running:

```powershell
# Execute seed script inside the backend container
docker-compose exec backend npm run seed
```

Or if that doesn't work:

```powershell
# Get into the backend container
docker-compose exec backend sh

# Then run the seed
npm run seed

# Exit the container
exit
```

## Method 3: Direct Database Access

If you have PostgreSQL client installed:

```powershell
# Connect to database
psql -h localhost -U postgres -d workforce

# Clear all data
TRUNCATE TABLE expenses, leave_requests, leave_balances, attendance, punch_records, shifts, employees, users CASCADE;

# Exit
\q

# Then restart backend to auto-seed
docker-compose restart backend
```

## Verify After Seeding

After reseeding, check the employees:

```powershell
# Connect to database
psql -h localhost -U postgres -d workforce

# Check employees
SELECT full_name, email, department, location FROM employees;

# You should see:
# - আহমেদ রহমান
# - রহমান হাসান  
# - ফাতিমা আক্তার
# - করিম উদ্দিন
# etc.
```

## If You Still See American Names

1. **Clear browser cache** - Press `Ctrl + Shift + Delete` and clear cache
2. **Hard refresh** - Press `Ctrl + F5` on the employees page
3. **Check database directly** - Use the SQL query above to verify
4. **Restart frontend** - `docker-compose restart frontend`

## Quick Commands Summary

```powershell
# Full reset (recommended)
docker-compose down -v
docker-compose up -d

# Just reseed (if containers running)
docker-compose exec backend npm run seed

# Check logs
docker-compose logs backend
```
