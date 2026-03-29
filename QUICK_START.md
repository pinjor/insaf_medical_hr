# Quick Start Guide - Get Frontend Running with Data

Follow these steps to get your application running with sample data:

## Step 1: Install Node.js (if not already installed)

If you see "npm is not recognized", install Node.js:
- Download from: https://nodejs.org/ (LTS version)
- Install and restart your terminal

## Step 2: Install Dependencies

```bash
npm install
```

## Step 3: Set Up PostgreSQL

1. **Install PostgreSQL** (if not installed):
   - Windows: Download from https://www.postgresql.org/download/windows/
   - macOS: `brew install postgresql@14`
   - Linux: `sudo apt install postgresql postgresql-contrib`

2. **Create Database**:
   ```bash
   psql -U postgres
   CREATE DATABASE workforce;
   \q
   ```

## Step 4: Configure Environment

Create a `.env` file in the root directory:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_postgres_password

# JWT Secret (generate a strong one!)
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars

# Server
PORT=3001

# Frontend
VITE_API_URL=http://localhost:3001/api

# Auto-seed on startup (optional)
SEED_DB=false
```

## Step 5: Start Backend Server

```bash
npm run dev:server
```

Wait for:
- ✅ Migrations completed
- ✅ Server running on http://localhost:3001

## Step 6: Seed Database with Sample Data

In a **new terminal**, run:

```bash
npm run seed
```

This will create:
- 5 sample users (with password: `password123`)
- 4 employees with full profiles
- 30 days of shifts
- 7 days of attendance records
- Leave requests and balances
- Expense claims

## Step 7: Start Frontend

In another terminal:

```bash
npm run dev
```

## Step 8: Login and Test

1. Open browser: `http://localhost:5173`
2. Login with:
   - **Email**: `john.doe@workforce.com`
   - **Password**: `password123`

3. Explore the application:
   - Dashboard with charts and stats
   - Employee list
   - Attendance records
   - Shifts calendar
   - Leave management
   - Expense claims

## Sample Login Credentials

All users have password: `password123`

- `admin@workforce.com` - Admin user
- `john.doe@workforce.com` - Engineering (Senior Developer)
- `jane.smith@workforce.com` - Marketing (Marketing Manager)
- `bob.johnson@workforce.com` - Sales (Sales Executive)
- `alice.williams@workforce.com` - HR (HR Manager)

## Troubleshooting

### Database Connection Error
- Verify PostgreSQL is running
- Check credentials in `.env`
- Test: `psql -U postgres -d workforce`

### Port Already in Use
- Change `PORT` in `.env`
- Or kill process using port 3001

### No Data Showing
- Make sure you ran `npm run seed`
- Check backend is running
- Verify database has data: `psql -U postgres -d workforce -c "SELECT COUNT(*) FROM employees;"`

## Next Steps

- Create your own employee record
- Test clock in/out functionality
- Add new shifts
- Create leave requests
- Submit expense claims

For detailed information, see:
- `POSTGRESQL_SETUP.md` - Full setup guide
- `SEED_DATA.md` - Sample data details
- `server/README.md` - API documentation
