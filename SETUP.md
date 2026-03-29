# Treal Workforce Suite - Setup Guide

Complete setup guide for PostgreSQL direct connection.

## Prerequisites

- Node.js 18+ installed
- PostgreSQL 14+ installed and running
- Git (optional)

## Step 1: Install PostgreSQL

### Windows
1. Download from [postgresql.org/download/windows](https://www.postgresql.org/download/windows/)
2. Run installer and remember the `postgres` user password

### macOS
```bash
brew install postgresql@14
brew services start postgresql@14
```

### Linux (Ubuntu/Debian)
```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
```

## Step 2: Create Database

```bash
psql -U postgres
CREATE DATABASE workforce;
\q
```

## Step 3: Install Dependencies

```bash
npm install
```

## Step 4: Configure Environment Variables

Create a `.env` file in the root directory:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Secret (generate a strong one!)
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars

# Server Port
PORT=3001

# Frontend API URL
VITE_API_URL=http://localhost:3001/api
```

## Step 5: Run Migrations

Migrations run automatically when you start the server! Just run:

```bash
npm run dev:server
```

You should see:
```
Running database migrations...
  ✓ 001_initial_schema.sql
Migrations completed successfully!
✅ Connected to PostgreSQL database
🚀 Server running on http://localhost:3001
```

## Step 6: Verify Database Setup

```bash
psql -U postgres -d workforce
\dt
```

You should see these tables:
- users
- employees
- shift_templates
- shifts
- attendance
- leave_types
- leave_balances
- leave_requests
- expense_categories
- expenses
- punch_records
- schema_migrations

Check default data:
```sql
SELECT COUNT(*) FROM shift_templates;  -- Should be 4
SELECT COUNT(*) FROM leave_types;      -- Should be 4
SELECT COUNT(*) FROM expense_categories; -- Should be 4
\q
```

## Step 7: Run the Application

### Option 1: Run Both Together (Recommended)
```bash
npm run dev:all
```

### Option 2: Run Separately

Terminal 1 (Backend):
```bash
npm run dev:server
```

Terminal 2 (Frontend):
```bash
npm run dev
```

## Step 8: Test Authentication

1. Open `http://localhost:5173` in your browser
2. You should see the login page
3. Click "Sign up" to create a new account
4. Enter your email, password, and full name
5. You'll be automatically logged in
6. You should be redirected to the dashboard

## Step 9: Create Your First Employee Record

After signing in, create an employee record. You can do this via SQL:

```sql
-- First, get your user ID
SELECT id, email FROM users WHERE email = 'your-email@example.com';

-- Then create employee record (replace USER_ID with actual ID)
INSERT INTO employees (
  user_id,
  employee_id,
  full_name,
  email,
  department,
  designation,
  status
) VALUES (
  'USER_ID_FROM_ABOVE',
  'EMP-001',
  'Your Full Name',
  'your-email@example.com',
  'Administration',
  'Administrator',
  'active'
);
```

## Troubleshooting

### Database Connection Error

**Error:** `Connection refused` or `password authentication failed`

**Solutions:**
1. Verify PostgreSQL is running:
   ```bash
   # Windows
   services.msc (check PostgreSQL service)
   
   # macOS/Linux
   pg_isready
   ```

2. Check database credentials in `.env`
3. Verify database exists: `psql -U postgres -l`
4. Test connection: `psql -U postgres -d workforce`

### Migration Errors

**Error:** Migration fails or tables already exist

**Solutions:**
1. Check migration status:
   ```sql
   SELECT * FROM schema_migrations;
   ```

2. If needed, manually fix database
3. Check server logs for detailed errors

### Authentication Not Working

1. Check browser console for errors
2. Verify backend server is running on port 3001
3. Check `VITE_API_URL` in `.env` matches backend URL
4. Verify JWT_SECRET is set in `.env`
5. Check server logs for authentication errors

### API Connection Errors

1. Verify backend is running: `curl http://localhost:3001/health`
2. Check `VITE_API_URL` in frontend `.env`
3. Check CORS settings (should be enabled by default)
4. Check browser console for network errors

### Port Already in Use

**Error:** `Port 3001 is already in use`

**Solutions:**
1. Change PORT in `.env` file
2. Kill the process:
   ```bash
   # Windows
   netstat -ano | findstr :3001
   taskkill /PID <PID> /F
   
   # macOS/Linux
   lsof -ti:3001 | xargs kill
   ```

## Next Steps

- Customize the database schema for your needs
- Set up additional authentication providers (Google, GitHub, etc.)
- Configure email templates
- Set up backup and monitoring

## Support

For issues:
1. Check Supabase documentation: https://supabase.com/docs
2. Check application console for errors
3. Review Supabase dashboard logs
