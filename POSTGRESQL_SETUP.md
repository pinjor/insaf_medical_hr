# PostgreSQL Direct Setup Guide

This guide will help you set up the application with direct PostgreSQL connection (no Supabase).

## Prerequisites

- Node.js 18+ installed
- PostgreSQL 14+ installed and running
- npm or yarn package manager

## Step 1: Install PostgreSQL

### Windows
1. Download PostgreSQL from [postgresql.org](https://www.postgresql.org/download/windows/)
2. Run the installer
3. Remember the password you set for the `postgres` user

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

1. Open PostgreSQL command line or pgAdmin
2. Create a new database:

```sql
CREATE DATABASE workforce;
```

Or using command line:
```bash
psql -U postgres
CREATE DATABASE workforce;
\q
```

## Step 3: Install Dependencies

```bash
npm install
```

This will install:
- Backend: Express, pg, bcryptjs, jsonwebtoken, cors, dotenv
- Frontend: All existing React dependencies

## Step 4: Configure Environment Variables

### Backend (.env in root or server/.env)

Create a `.env` file in the root directory:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Secret (change this in production!)
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars

# Server Port
PORT=3001
```

### Frontend (.env)

Create a `.env` file in the root directory (or update existing):

```env
VITE_API_URL=http://localhost:3001/api
```

## Step 5: Start the Backend Server

The migrations will run automatically when the server starts!

```bash
# Start backend server (migrations run automatically)
npm run dev:server
```

Or start both frontend and backend together:

```bash
npm run dev:all
```

You should see:
```
Running database migrations...
  ✓ 001_initial_schema.sql
Migrations completed successfully!
✅ Connected to PostgreSQL database
🚀 Server running on http://localhost:3001
```

## Step 6: Start the Frontend

In a new terminal:

```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Step 7: Verify Setup

1. **Check Database Tables**
   ```bash
   psql -U postgres -d workforce
   \dt
   ```
   You should see all tables created.

2. **Test API Health**
   ```bash
   curl http://localhost:3001/health
   ```
   Should return: `{"status":"ok","database":"connected"}`

3. **Test Frontend**
   - Open `http://localhost:5173`
   - Sign up a new account
   - Verify you can log in

## Migration System

### Automatic Migrations

Migrations run automatically when the server starts. The system:
- Creates a `schema_migrations` table to track executed migrations
- Runs all `.sql` files in `server/migrations/` in order
- Only runs migrations that haven't been executed yet

### Manual Migration

If you need to run migrations manually:

```bash
npm run migrate
```

### Adding New Migrations

1. Create a new file in `server/migrations/`:
   - Format: `002_description.sql`, `003_another_change.sql`, etc.
2. Write your SQL in the file
3. Restart the server - migrations run automatically

## Database Connection

The application uses a connection pool:
- Max connections: 20
- Idle timeout: 30 seconds
- Connection timeout: 2 seconds

## API Endpoints

All endpoints are prefixed with `/api`:

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login
- `GET /api/auth/me` - Get current user

### Employees
- `GET /api/employees` - Get all employees
- `GET /api/employees/:id` - Get employee by ID
- `GET /api/employees/user/:userId` - Get employee by user ID
- `POST /api/employees` - Create employee
- `PUT /api/employees/:id` - Update employee
- `DELETE /api/employees/:id` - Delete employee
- `GET /api/employees/search/:query` - Search employees

### Attendance
- `GET /api/attendance/date/:date` - Get attendance for date
- `GET /api/attendance/employee/:employeeId` - Get employee attendance
- `POST /api/attendance/clock-in` - Clock in
- `POST /api/attendance/clock-out` - Clock out
- `GET /api/attendance/punch-records/:employeeId` - Get punch records

### Shifts
- `GET /api/shifts/templates` - Get shift templates
- `GET /api/shifts` - Get shifts (with query params)
- `GET /api/shifts/employee/:employeeId` - Get employee shifts
- `POST /api/shifts` - Create shift

### Leave
- `GET /api/leave/types` - Get leave types
- `GET /api/leave/balance/:employeeId` - Get leave balance
- `GET /api/leave/requests` - Get leave requests
- `POST /api/leave/requests` - Create leave request
- `PUT /api/leave/requests/:id/status` - Update request status

### Expenses
- `GET /api/expenses/categories` - Get expense categories
- `GET /api/expenses` - Get expenses
- `POST /api/expenses` - Create expense
- `PUT /api/expenses/:id/status` - Update expense status

## Troubleshooting

### Database Connection Error

**Error:** `Connection refused` or `password authentication failed`

**Solutions:**
1. Verify PostgreSQL is running: `pg_isready` or check service status
2. Check database credentials in `.env`
3. Verify database exists: `psql -U postgres -l`
4. Check PostgreSQL is listening: `netstat -an | grep 5432`

### Migration Errors

**Error:** Migration fails or tables already exist

**Solutions:**
1. Check `schema_migrations` table: `SELECT * FROM schema_migrations;`
2. Manually fix the database if needed
3. Remove problematic migration from `schema_migrations` table if needed
4. Check PostgreSQL logs for detailed error messages

### Port Already in Use

**Error:** `Port 3001 is already in use`

**Solutions:**
1. Change PORT in `.env` file
2. Kill the process using port 3001:
   ```bash
   # Windows
   netstat -ano | findstr :3001
   taskkill /PID <PID> /F
   
   # macOS/Linux
   lsof -ti:3001 | xargs kill
   ```

### CORS Errors

**Error:** CORS policy blocking requests

**Solutions:**
1. Verify `VITE_API_URL` in frontend `.env` matches backend URL
2. Check backend CORS is enabled (it is by default)
3. Verify backend server is running

## Production Deployment

### Environment Variables

Make sure to set strong values:
- `JWT_SECRET`: Use a long, random string (32+ characters)
- `DB_PASSWORD`: Strong database password
- `DB_HOST`: Your production database host

### Database Security

1. Use SSL connections in production
2. Restrict database access to application server only
3. Use connection pooling
4. Regular backups

### Server Security

1. Use HTTPS
2. Set secure CORS origins
3. Rate limiting
4. Input validation
5. SQL injection prevention (use parameterized queries - already implemented)

## Next Steps

1. Create your first user account
2. Create an employee record linked to your user
3. Test all features
4. Set up production database
5. Deploy backend and frontend
