# ⚡ Quick Fix: Backend Connection Error

## Error: `ERR_EMPTY_RESPONSE` or `Failed to fetch`

### Solution: Restart Backend Server

1. **Stop all server processes:**
   ```powershell
   Get-Process | Where-Object {$_.ProcessName -like "*bun*"} | Stop-Process -Force
   ```

2. **Kill any process on port 3001:**
   ```powershell
   netstat -ano | findstr ":3001.*LISTENING"
   # Note the PID, then:
   taskkill /PID <PID> /F
   ```

3. **Start the backend server:**
   ```powershell
   cd F:\workflow-spark
   bun run dev:server
   ```

4. **Wait for this message:**
   ```
   🚀 Server running on http://0.0.0.0:3001
   ✅ PostgreSQL is ready!
   ```

5. **Test the connection:**
   - Open: http://localhost:3001/health
   - Should return: `{"status":"ok","database":"connected"}`

6. **Try logging in again:**
   - Frontend: http://localhost:5173
   - Use your credentials

## If Still Not Working

### Check Database:
```powershell
docker ps | findstr postgres
# If not running:
docker-compose up -d postgres
```

### Check Server Console:
Look for error messages in the server console. Common issues:
- Database connection failed
- Missing environment variables
- Port already in use

### Verify .env file exists:
```env
DB_HOST=localhost
DB_PORT=5434
DB_NAME=workforce
DB_USER=postgres
DB_PASSWORD=postgres123
JWT_SECRET=your-super-secret-jwt-key-change-in-production-min-32-chars
```

## Alternative: Use Docker

If local server keeps having issues, use Docker:

```bash
docker-compose up backend
```

Then access at: http://localhost:3001
