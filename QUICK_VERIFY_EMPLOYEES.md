# Quick Employee Data Verification Guide

Since npm is not available, here are alternative ways to verify employee data:

## Option 1: Using SQL Script (Easiest)

### Using pgAdmin or DBeaver:
1. Open your PostgreSQL client (pgAdmin, DBeaver, or any SQL client)
2. Connect to your database (`workforce`)
3. Open the file: `server/scripts/verify-employees-simple.sql`
4. Copy and paste the queries, or run the entire file
5. Review the results

### Using psql (if available):
```bash
# Find psql (usually in PostgreSQL installation directory)
# Common locations:
# C:\Program Files\PostgreSQL\15\bin\psql.exe
# C:\Program Files\PostgreSQL\14\bin\psql.exe

# Connect to database
"C:\Program Files\PostgreSQL\15\bin\psql.exe" -U postgres -d workforce

# Then run:
\i server/scripts/verify-employees-simple.sql
```

## Option 2: Quick SQL Queries

Copy and paste these into your SQL client:

```sql
-- 1. Count employees
SELECT COUNT(*) as "Total Employees" FROM employees;

-- 2. View all employees
SELECT 
    employee_id,
    full_name,
    email,
    department,
    designation,
    status,
    created_at
FROM employees
ORDER BY created_at DESC;

-- 3. Check for issues
SELECT 
    COUNT(*) FILTER (WHERE user_id IS NULL) as "Missing User ID",
    COUNT(*) FILTER (WHERE full_name IS NULL OR full_name = '') as "Missing Name",
    COUNT(*) FILTER (WHERE email IS NULL OR email = '') as "Missing Email"
FROM employees;
```

## Option 3: Find Node.js/npm

If you want to use the TypeScript script, find where Node.js is installed:

### Windows:
1. Check common locations:
   - `C:\Program Files\nodejs\npm.cmd`
   - `C:\Program Files (x86)\nodejs\npm.cmd`
   - `%APPDATA%\npm\npm.cmd`

2. Or search for npm:
   ```powershell
   Get-ChildItem -Path "C:\Program Files" -Filter "npm.cmd" -Recurse -ErrorAction SilentlyContinue
   Get-ChildItem -Path "C:\Program Files (x86)" -Filter "npm.cmd" -Recurse -ErrorAction SilentlyContinue
   ```

3. Once found, add to PATH or use full path:
   ```powershell
   & "C:\Program Files\nodejs\npm.cmd" run verify-employees
   ```

## Option 4: Check via API (if server is running)

If your backend server is running, you can check via API:

```powershell
# Get all employees (requires authentication token)
$token = "YOUR_JWT_TOKEN"
$headers = @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}
Invoke-RestMethod -Uri "http://localhost:3001/api/employees" -Headers $headers -Method GET
```

## What to Look For

### ✅ Good Signs:
- Employees table has records
- All employees have `user_id` set
- No duplicate `employee_id` or `email` values
- All required fields are present
- `created_at` and `updated_at` timestamps are set

### ⚠️ Warning Signs:
- Employees without `user_id` (they can't log in)
- Duplicate `employee_id` or `email` values
- Missing required fields (`full_name`, `email`, `employee_id`)
- Invalid `status` values (should be 'active', 'inactive', or 'on-leave')

## Quick Test

Run this single query to get a quick overview:

```sql
SELECT 
    COUNT(*) as total_employees,
    COUNT(*) FILTER (WHERE user_id IS NOT NULL) as with_user_account,
    COUNT(*) FILTER (WHERE status = 'active') as active,
    MIN(created_at) as first_created,
    MAX(created_at) as last_created
FROM employees;
```

This will show you:
- Total number of employees
- How many have user accounts
- How many are active
- When the first and last employees were created
