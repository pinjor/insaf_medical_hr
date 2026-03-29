# Running the Application Without Docker

Yes, you can run the application completely without Docker! Here's how:

## Prerequisites

1. **Node.js** (v18+) and **Bun** (or npm)
2. **PostgreSQL** (v14+) installed locally OR use Docker only for PostgreSQL
3. **Git** (if cloning the repository)

## Option 1: Full Local Setup (No Docker at All)

### Step 1: Install PostgreSQL Locally

1. Download and install PostgreSQL from: https://www.postgresql.org/download/
2. During installation, remember the password you set for the `postgres` user
3. Start PostgreSQL service (usually starts automatically on Windows)

### Step 2: Create Database

Open PostgreSQL command line (psql) or pgAdmin and run:

```sql
CREATE DATABASE workforce;
```

### Step 3: Configure Environment Variables

Create a `.env` file in the root directory (copy from `env.example`):

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_postgres_password_here

# JWT Secret
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars

# Server Configuration
PORT=3001
NODE_ENV=development

# Frontend API URL
VITE_API_URL=http://localhost:3001/api

# CORS Configuration
FRONTEND_URL=http://localhost:5173

# Database Seeding
SEED_DB=false
WAIT_FOR_DB=false
```

**Important:** Replace `your_postgres_password_here` with your actual PostgreSQL password.

### Step 4: Install Dependencies

```bash
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install
cd ..
```

### Step 5: Run Database Migrations

```bash
npm run migrate
```

### Step 6: (Optional) Seed Database with Sample Data

```bash
npm run seed
```

### Step 7: Start the Application

**Terminal 1 - Backend:**
```bash
bun run dev:server
# OR if you don't have bun:
cd server
npm run dev
```

**Terminal 2 - Frontend:**
```bash
npm run dev
```

### Step 8: Access the Application

- Frontend: http://localhost:5173
- Backend API: http://localhost:3001
- Health Check: http://localhost:3001/health

---

## Option 2: Hybrid Setup (PostgreSQL in Docker, App Locally)

If you prefer to keep PostgreSQL in Docker but run the app locally:

### Step 1: Start Only PostgreSQL Container

```bash
docker-compose up -d postgres
```

This will start PostgreSQL on port 5432 (or 5434 if you changed it).

### Step 2: Configure Environment Variables

Update your `.env` file:

```env
DB_HOST=localhost
DB_PORT=5432  # or 5434 if you changed it in docker-compose.yml
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=postgres123  # Default Docker password
```

### Step 3: Run Migrations and Start App

```bash
# Run migrations
npm run migrate

# (Optional) Seed database
npm run seed

# Start backend (Terminal 1)
bun run dev:server

# Start frontend (Terminal 2)
npm run dev
```

---

## Quick Start Script

You can also use the existing script to run both frontend and backend:

```bash
npm run dev:all
```

This runs both servers concurrently in one terminal.

---

## Troubleshooting

### PostgreSQL Connection Issues

1. **Check if PostgreSQL is running:**
   ```bash
   # Windows
   Get-Service postgresql*
   
   # Or check in Services (services.msc)
   ```

2. **Test connection:**
   ```bash
   psql -U postgres -h localhost -d workforce
   ```

3. **Check port:**
   - Default PostgreSQL port is 5432
   - If you have multiple PostgreSQL instances, check which port is in use

### Port Already in Use

If port 3001 or 5173 is already in use:

1. **Backend (3001):**
   - Change `PORT=3001` to another port in `.env`
   - Update `VITE_API_URL` in `.env` to match

2. **Frontend (5173):**
   - Vite will automatically use the next available port
   - Or specify: `npm run dev -- --port 5174`

### Database Migration Errors

If migrations fail:

1. Check database connection in `.env`
2. Ensure database exists: `CREATE DATABASE workforce;`
3. Check user permissions

---

## Development Workflow

1. **Backend changes:** The server auto-reloads with `bun --watch` or `tsx watch`
2. **Frontend changes:** Vite hot-reloads automatically
3. **Database changes:** Run migrations: `npm run migrate`

---

## Production Build

To build for production:

```bash
# Build frontend
npm run build

# Build backend
npm run build:server

# Start production server
npm run start:server
```

---

## Benefits of Running Without Docker

✅ Faster development (no container overhead)  
✅ Easier debugging (direct access to logs)  
✅ Better IDE integration  
✅ No Docker Desktop required  
✅ More control over environment  

---

## When to Use Docker

Use Docker if:
- You want consistent environment across team
- You're deploying to production
- You don't want to install PostgreSQL locally
- You prefer containerized development

---

## Current Status

Based on your setup, you're already running:
- ✅ Backend locally (bun on port 3001)
- ✅ Frontend locally (vite on port 5173)
- ⚠️ PostgreSQL in Docker (or local - check your setup)

You can keep this hybrid approach or go fully local by installing PostgreSQL.
