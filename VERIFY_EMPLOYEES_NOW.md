# Verify Employee Data - No npm Required

Since npm is not available, use one of these methods:

## ✅ Method 1: SQL Queries (Recommended - No Tools Needed)

Open any SQL client (pgAdmin, DBeaver, VS Code with SQL extension, or even psql) and run these queries:

### Quick Check (Copy & Paste):

```sql
-- ============================================
-- QUICK OVERVIEW
-- ============================================
SELECT 
    COUNT(*) as "Total Employees",
    COUNT(*) FILTER (WHERE user_id IS NOT NULL) as "With User Account",
    COUNT(*) FILTER (WHERE status = 'active') as "Active",
    COUNT(*) FILTER (WHERE status = 'inactive') as "Inactive"
FROM employees;
```

### View All Employees:

```sql
SELECT 
    employee_id as "ID",
    full_name as "Name",
    email as "Email",
    department as "Department",
    designation as "Designation",
    status as "Status",
    join_date as "Join Date",
    created_at as "Created"
FROM employees
ORDER BY created_at DESC;
```

### Check for Problems:

```sql
-- Employees without user accounts
SELECT 
    employee_id,
    full_name,
    email,
    'Missing User Account' as issue
FROM employees
WHERE user_id IS NULL;

-- Duplicate employee IDs
SELECT employee_id, COUNT(*) as count
FROM employees
GROUP BY employee_id
HAVING COUNT(*) > 1;

-- Duplicate emails
SELECT email, COUNT(*) as count
FROM employees
GROUP BY email
HAVING COUNT(*) > 1;

-- Missing required fields
SELECT 
    employee_id,
    full_name,
    CASE 
        WHEN full_name IS NULL OR full_name = '' THEN 'Missing Name'
        WHEN email IS NULL OR email = '' THEN 'Missing Email'
        WHEN employee_id IS NULL OR employee_id = '' THEN 'Missing Employee ID'
    END as issue
FROM employees
WHERE full_name IS NULL OR full_name = '' 
   OR email IS NULL OR email = ''
   OR employee_id IS NULL OR employee_id = '';
```

## ✅ Method 2: Use the SQL File

1. Open `server/scripts/verify-employees-simple.sql` in any text editor
2. Copy all the SQL queries
3. Paste into your PostgreSQL client
4. Run all queries
5. Review the results

## ✅ Method 3: Find PostgreSQL Tools

If you have PostgreSQL installed, you can use `psql`:

### Find psql:
```powershell
# Common locations:
Get-ChildItem -Path "C:\Program Files" -Filter "psql.exe" -Recurse -ErrorAction SilentlyContinue -Depth 2
Get-ChildItem -Path "C:\Program Files (x86)" -Filter "psql.exe" -Recurse -ErrorAction SilentlyContinue -Depth 2
```

### Once found, connect:
```powershell
# Replace with your actual path
& "C:\Program Files\PostgreSQL\15\bin\psql.exe" -U postgres -d workforce

# Then run:
\i server/scripts/verify-employees-simple.sql
```

## ✅ Method 4: Check via API (If Server Running)

If your backend server is running on port 3001:

```powershell
# First, you need to get a JWT token by logging in
# Then use it to query employees:

$token = "YOUR_JWT_TOKEN_HERE"
$response = Invoke-RestMethod -Uri "http://localhost:3001/api/employees" -Headers @{
    "Authorization" = "Bearer $token"
    "Content-Type" = "application/json"
}
$response | Format-Table
```

## What Each Check Tells You

### ✅ Total Employees
- Should show the number of employees in your database
- If 0, no employees have been created yet

### ✅ With User Account
- Employees that can log in (have linked user account)
- If this is less than total, some employees can't log in

### ✅ Active/Inactive Status
- Shows distribution of employee statuses
- Most should be "active"

### ⚠️ Missing User Account
- Employees without `user_id` cannot log in
- These need to be linked to user accounts

### ⚠️ Duplicate IDs/Emails
- Should be 0 - duplicates indicate a problem
- Database constraints should prevent this, but check anyway

### ⚠️ Missing Required Fields
- Should be 0 - all employees need name, email, and employee_id
- If any found, data is incomplete

## Expected Results

If everything is working correctly, you should see:
- ✅ Total Employees > 0 (if you've created any)
- ✅ All employees have user accounts (if they need to log in)
- ✅ No duplicate employee_ids
- ✅ No duplicate emails
- ✅ No missing required fields

## Troubleshooting

### "No employees found"
- Employees haven't been created yet
- Create employees via UI or API
- Or check if you're connected to the correct database

### "Employees without user accounts"
- These employees were created without linking to users
- They can't log in
- Fix by creating user accounts and updating employee records

### "Duplicate IDs/Emails"
- This shouldn't happen (database prevents it)
- If you see this, there's a bug in the creation logic
- Check the employee creation code

## Next Steps

1. **Run the quick overview query** to see current state
2. **Review the results** - are there any issues?
3. **Fix any problems** found
4. **Re-run queries** to verify fixes

---

**The SQL queries above are the fastest way to verify your employee data without needing npm or any special tools!**
