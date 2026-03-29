# Migration from Supabase to Direct PostgreSQL - Complete ✅

## Summary

The application has been successfully migrated from Supabase to a direct PostgreSQL connection with an Express.js backend server.

## What Changed

### Backend
- ✅ Created Express.js REST API server (`server/`)
- ✅ Direct PostgreSQL connection using `pg` library
- ✅ Automatic migration system that runs on server startup
- ✅ JWT-based authentication (replacing Supabase Auth)
- ✅ Password hashing with bcryptjs
- ✅ All API routes with authentication middleware

### Frontend
- ✅ Removed Supabase client dependencies
- ✅ Created API client (`src/lib/api-client.ts`) for REST API calls
- ✅ Updated all services to use REST API endpoints
- ✅ Updated AuthContext to use JWT tokens
- ✅ Updated all components to work with new API

### Database
- ✅ Migration SQL moved to `server/migrations/001_initial_schema.sql`
- ✅ Automatic migration tracking via `schema_migrations` table
- ✅ All tables and relationships preserved

## New Structure

```
project/
├── server/                    # Backend Express.js server
│   ├── index.ts              # Main server entry
│   ├── db/
│   │   ├── connection.ts     # PostgreSQL connection
│   │   └── migrate.ts        # Migration runner
│   ├── middleware/
│   │   └── auth.ts           # JWT authentication
│   ├── routes/               # API routes
│   └── migrations/           # SQL migration files
├── src/                      # Frontend React app
│   ├── lib/
│   │   └── api-client.ts    # API client for REST calls
│   ├── services/            # Service layer (updated)
│   └── contexts/
│       └── AuthContext.tsx  # Updated for JWT
└── .env                      # Environment variables
```

## Environment Variables

### Required Variables

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=your_password

# JWT Secret (min 32 characters)
JWT_SECRET=your-super-secret-jwt-key-change-in-production

# Server
PORT=3001

# Frontend
VITE_API_URL=http://localhost:3001/api
```

## Running the Application

### Development

Start both servers:
```bash
npm run dev:all
```

Or separately:
```bash
# Terminal 1: Backend
npm run dev:server

# Terminal 2: Frontend
npm run dev
```

### Production

```bash
# Build backend
npm run build:server

# Start backend
npm run start:server

# Build frontend
npm run build
```

## Migration System

Migrations run automatically when the server starts:
1. Checks `schema_migrations` table
2. Finds all `.sql` files in `server/migrations/`
3. Runs only pending migrations
4. Tracks executed migrations

To add a new migration:
1. Create `server/migrations/002_description.sql`
2. Add your SQL
3. Restart server - migration runs automatically

## API Endpoints

All endpoints are prefixed with `/api`:

- **Auth**: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`
- **Employees**: `/api/employees/*`
- **Attendance**: `/api/attendance/*`
- **Shifts**: `/api/shifts/*`
- **Leave**: `/api/leave/*`
- **Expenses**: `/api/expenses/*`

See `server/README.md` for complete API documentation.

## Removed Dependencies

- ❌ `@supabase/supabase-js` - Removed
- ❌ Supabase client files - Deleted
- ❌ Supabase types - Deleted

## New Dependencies

### Backend
- ✅ `express` - Web framework
- ✅ `pg` - PostgreSQL client
- ✅ `bcryptjs` - Password hashing
- ✅ `jsonwebtoken` - JWT tokens
- ✅ `cors` - CORS middleware
- ✅ `dotenv` - Environment variables
- ✅ `tsx` - TypeScript execution

### Frontend
- ✅ No new dependencies (uses existing fetch API)

## Authentication Flow

### Old (Supabase)
```
User → Supabase Auth → Session → Supabase Client → Database
```

### New (JWT)
```
User → API Login → JWT Token → API Client → Express API → PostgreSQL
```

## Database Schema

All tables remain the same:
- `users` - User accounts (replaces Supabase auth.users)
- `employees` - Employee records
- `shifts`, `shift_templates` - Shift management
- `attendance`, `punch_records` - Attendance tracking
- `leave_types`, `leave_balances`, `leave_requests` - Leave management
- `expense_categories`, `expenses` - Expense management

## Next Steps

1. **Set up PostgreSQL database**
   - Install PostgreSQL 14+
   - Create database: `CREATE DATABASE workforce;`

2. **Configure environment variables**
   - Copy `.env.example` to `.env`
   - Fill in database credentials
   - Set a strong JWT_SECRET

3. **Start the server**
   - Run `npm run dev:server`
   - Migrations will run automatically
   - Verify: `curl http://localhost:3001/health`

4. **Start the frontend**
   - Run `npm run dev`
   - Visit `http://localhost:5173`

5. **Test authentication**
   - Sign up a new account
   - Log in
   - Create an employee record

## Documentation

- **Setup**: See `POSTGRESQL_SETUP.md`
- **Authentication**: See `AUTHENTICATION.md` (updated)
- **Backend API**: See `server/README.md`
- **Backend Integration**: See `BACKEND_INTEGRATION.md` (updated)

## Troubleshooting

### Database Connection Issues
- Verify PostgreSQL is running
- Check database credentials in `.env`
- Test connection: `psql -U postgres -d workforce`

### Migration Issues
- Check `schema_migrations` table
- Verify SQL files in `server/migrations/`
- Check server logs for errors

### API Connection Issues
- Verify backend is running: `curl http://localhost:3001/health`
- Check `VITE_API_URL` in frontend `.env`
- Check CORS settings

### Authentication Issues
- Verify JWT_SECRET is set
- Check token in localStorage: `localStorage.getItem('auth_token')`
- Check server logs for auth errors

## Success Indicators

✅ Server starts without errors
✅ Migrations run successfully
✅ Health check returns: `{"status":"ok","database":"connected"}`
✅ Frontend connects to API
✅ User can sign up and log in
✅ JWT token is stored in localStorage
✅ Protected routes work correctly

---

**Migration completed successfully!** 🎉
