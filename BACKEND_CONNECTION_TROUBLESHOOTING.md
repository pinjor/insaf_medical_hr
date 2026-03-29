# 🔧 Backend Connection Troubleshooting Guide

## Error: `ERR_EMPTY_RESPONSE` or `Failed to fetch`

This error means the frontend cannot connect to the backend server.

## Quick Fixes

### 1. **Check if Backend is Running**

```bash
# Check if port 3001 is listening
netstat -ano | findstr ":3001.*LISTENING"

# Or test the health endpoint
curl http://localhost:3001/health
```

### 2. **Start the Backend Server**

If the backend is not running, start it:

```bash
# Using Bun (recommended)
bun run dev:server

# Or using npm
npm run dev:server
```

### 3. **Check Server Console**

Look for these messages in the server console:
- ✅ `🚀 Server running on http://0.0.0.0:3001`
- ✅ `✅ PostgreSQL is ready!`
- ✅ `Migrations completed successfully!`

### 4. **Verify Database Connection**

The backend needs PostgreSQL to be running. Check:

```bash
# Check if PostgreSQL container is running
docker ps | findstr postgres

# If not running, start it
docker-compose up -d postgres
```

### 5. **Check Environment Variables**

Make sure `.env` file exists with:
```env
DB_HOST=localhost
DB_PORT=5434
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=postgres123
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars
```

### 6. **CORS Configuration**

If you see CORS errors, check `server/middleware/security.ts`:
- CORS is configured to allow `*` (all origins) by default
- For production, set `ALLOWED_ORIGINS` or `FRONTEND_URL` in `.env`

### 7. **Port Conflicts**

If port 3001 is already in use:
```bash
# Find what's using port 3001
netstat -ano | findstr ":3001"

# Kill the process (replace PID with actual process ID)
taskkill /PID <PID> /F
```

### 8. **Firewall/Antivirus**

Sometimes firewall or antivirus can block connections:
- Temporarily disable to test
- Add exception for port 3001

## Expected Server Startup Output

When the server starts correctly, you should see:

```
🔍 [DB] Connection config: {...}
✅ [ATTENDANCE-CORRECTIONS] Route file loaded successfully
✅ [SERVER] Attendance corrections routes registered
⏳ Waiting for PostgreSQL to be ready...
✅ Connected to PostgreSQL database
✅ PostgreSQL is ready!
Running database migrations...
  No pending migrations
Migrations completed successfully!
🚀 Server running on http://0.0.0.0:3001
📊 Health check: http://localhost:3001/health
```

## Testing the Connection

### Test Health Endpoint:
```bash
curl http://localhost:3001/health
```

Expected response:
```json
{"status":"ok","database":"connected","timestamp":"..."}
```

### Test Login Endpoint:
```bash
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"test@example.com\",\"password\":\"password\"}"
```

## Common Issues

### Issue 1: Database Connection Failed
**Solution**: Make sure PostgreSQL is running on port 5434
```bash
docker-compose up -d postgres
```

### Issue 2: Port Already in Use
**Solution**: Kill the process using port 3001 or change the port in `.env`

### Issue 3: Server Crashes on Startup
**Solution**: Check server console for error messages, usually related to:
- Missing environment variables
- Database connection issues
- Missing dependencies

### Issue 4: CORS Errors
**Solution**: The CORS is configured to allow all origins by default. If issues persist:
1. Check browser console for specific CORS error
2. Verify `server/middleware/security.ts` CORS configuration
3. Ensure frontend URL matches allowed origins

## Frontend Configuration

Make sure your frontend is configured to use the correct API URL:

**Development (default):**
- API URL: `http://localhost:3001/api`

**Docker:**
- API URL: `http://localhost:3001/api` (from browser perspective)

The API URL is set in `src/lib/api-client.ts`:
```typescript
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001/api";
```

## Still Having Issues?

1. **Check server logs** - Look for error messages in the server console
2. **Check browser console** - Look for detailed error messages
3. **Check network tab** - See the actual HTTP request/response
4. **Verify all services are running**:
   - Frontend: `http://localhost:5173`
   - Backend: `http://localhost:3001`
   - Database: `localhost:5434`
