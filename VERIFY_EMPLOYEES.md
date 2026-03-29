# Employee Data Verification Guide

This guide helps you verify that employee data is properly saved in the database.

## Quick Verification

### Option 1: Using the TypeScript Script (Recommended)

If you have Node.js and npm installed, run:

```bash
cd server
npm run verify-employees
```

This script will:
- ✅ Test database connection
- 📊 Show total employee count
- 📋 Display all employee details
- 🔍 Check for data integrity issues:
  - Missing user_id references
  - Invalid user_id references
  - Duplicate employee_ids
  - Duplicate emails
  - Missing required fields

### Option 2: Using SQL Script

If you prefer to use SQL directly, run:

```bash
# Connect to your database
psql -U postgres -d workforce

# Then run the verification script
\i server/scripts/verify-employees.sql
```

Or copy and paste the SQL queries from `server/scripts/verify-employees.sql` into your PostgreSQL client.

### Option 3: Manual SQL Queries

Run these queries in your PostgreSQL database:

```sql
-- 1. Check total employee count
SELECT COUNT(*) as total_employees FROM employees;

-- 2. View all employees
SELECT 
  employee_id,
  full_name,
  email,
  department,
  designation,
  status,
  join_date,
  created_at
FROM employees
ORDER BY created_at DESC;

-- 3. Check for employees with user accounts
SELECT 
  e.employee_id,
  e.full_name,
  e.email,
  u.email as user_email,
  u.role as user_role
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
ORDER BY e.created_at DESC;

-- 4. Check for data integrity issues
-- Missing user_id
SELECT COUNT(*) as employees_without_user_id 
FROM employees 
WHERE user_id IS NULL;

-- Invalid user_id
SELECT COUNT(*) as employees_with_invalid_user_id
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
WHERE e.user_id IS NOT NULL AND u.id IS NULL;

-- Duplicate employee_ids
SELECT employee_id, COUNT(*) as count
FROM employees
GROUP BY employee_id
HAVING COUNT(*) > 1;

-- Duplicate emails
SELECT email, COUNT(*) as count
FROM employees
GROUP BY email
HAVING COUNT(*) > 1;
```

## What to Look For

### ✅ Good Signs:
- Employees have valid `user_id` references
- No duplicate `employee_id` values
- No duplicate email addresses
- All required fields (full_name, email, employee_id) are present
- `created_at` and `updated_at` timestamps are set

### ⚠️ Warning Signs:
- Employees without `user_id` (they won't be able to log in)
- Invalid `user_id` references (user doesn't exist)
- Duplicate `employee_id` or email values
- Missing required fields

## Common Issues and Solutions

### Issue: No employees found in database

**Possible causes:**
1. No employees have been created yet
2. Database connection issue
3. Wrong database selected

**Solution:**
1. Check if you're connected to the correct database
2. Try creating an employee through the UI
3. Verify database connection settings in `.env`

### Issue: Employees without user_id

**Possible causes:**
1. Employee was created without linking to a user account
2. User account was deleted but employee record remains

**Solution:**
1. Create a user account for the employee
2. Update the employee record with the correct `user_id`:
   ```sql
   UPDATE employees 
   SET user_id = 'USER_ID_HERE' 
   WHERE id = 'EMPLOYEE_ID_HERE';
   ```

### Issue: Duplicate employee_ids

**Possible causes:**
1. Employee ID generation logic issue
2. Manual insertion with duplicate IDs

**Solution:**
1. Check the employee creation logic in `server/routes/employees.ts`
2. Fix duplicate IDs manually:
   ```sql
   -- Find duplicates
   SELECT employee_id, COUNT(*) 
   FROM employees 
   GROUP BY employee_id 
   HAVING COUNT(*) > 1;
   
   -- Update duplicates with unique IDs
   UPDATE employees 
   SET employee_id = 'EMP-' || LPAD(ROW_NUMBER() OVER()::text, 6, '0')
   WHERE employee_id IN (
     SELECT employee_id 
     FROM employees 
     GROUP BY employee_id 
     HAVING COUNT(*) > 1
   );
   ```

## Testing Employee Creation

To test if employee creation is working:

1. **Via UI:**
   - Log in as admin or manager
   - Navigate to Employees page
   - Click "Add Employee"
   - Fill in the form and submit
   - Run verification script to confirm data was saved

2. **Via API:**
   ```bash
   curl -X POST http://localhost:3001/api/employees \
     -H "Content-Type: application/json" \
     -H "Authorization: Bearer YOUR_TOKEN" \
     -d '{
       "full_name": "Test Employee",
       "email": "test@example.com",
       "department": "Engineering",
       "designation": "Developer",
       "status": "active"
     }'
   ```

3. **Via SQL (for testing):**
   ```sql
   -- First, get or create a user
   INSERT INTO users (email, password_hash, full_name, role)
   VALUES ('test@example.com', '$2a$10$...', 'Test User', 'employee')
   ON CONFLICT (email) DO NOTHING
   RETURNING id;
   
   -- Then create employee
   INSERT INTO employees (
     user_id,
     employee_id,
     full_name,
     email,
     department,
     designation,
     status
   ) VALUES (
     (SELECT id FROM users WHERE email = 'test@example.com'),
     'EMP-000001',
     'Test Employee',
     'test@example.com',
     'Engineering',
     'Developer',
     'active'
   );
   ```

## Database Schema Reference

The `employees` table has the following structure:

```sql
CREATE TABLE employees (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES users(id),
  employee_id VARCHAR(50) UNIQUE NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20),
  department VARCHAR(100),
  designation VARCHAR(100),
  location VARCHAR(100),
  address TEXT,
  manager_id UUID REFERENCES employees(id),
  emergency_contact VARCHAR(20),
  join_date DATE NOT NULL,
  status VARCHAR(20) DEFAULT 'active',
  avatar VARCHAR(10),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

## Need Help?

If you encounter issues:
1. Check server logs for errors
2. Verify database connection settings
3. Ensure migrations have been run
4. Check that the backend server is running
