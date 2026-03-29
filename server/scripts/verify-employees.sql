-- Employee Data Verification Script
-- Run this script in your PostgreSQL database to verify employee data

\echo '🔍 Verifying employee data in database...'
\echo ''

-- Test connection
SELECT NOW() as "Database Connection Test";
\echo ''

-- Get total count of employees
SELECT COUNT(*) as "Total Employees" FROM employees;
\echo ''

-- Get all employees with their related user data
\echo '📋 Employee Details:'
\echo '================================================================================'
SELECT 
  e.employee_id as "Employee ID",
  e.full_name as "Name",
  e.email as "Email",
  COALESCE(e.phone, 'N/A') as "Phone",
  COALESCE(e.department, 'N/A') as "Department",
  COALESCE(e.designation, 'N/A') as "Designation",
  COALESCE(e.location, 'N/A') as "Location",
  e.status as "Status",
  e.join_date as "Join Date",
  COALESCE(e.avatar, 'N/A') as "Avatar",
  e.user_id as "User ID",
  COALESCE(u.email, 'N/A') as "User Email",
  COALESCE(u.role, 'N/A') as "User Role",
  e.created_at as "Created At",
  e.updated_at as "Updated At"
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
ORDER BY e.created_at DESC;
\echo ''

-- Check for data integrity issues
\echo '🔍 Checking for data integrity issues...'
\echo ''

-- Check for employees without user_id
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '✅ All employees have user_id'
    ELSE '⚠️  Found ' || COUNT(*) || ' employee(s) without user_id'
  END as "User ID Check"
FROM employees 
WHERE user_id IS NULL;
\echo ''

-- Check for employees with invalid user_id
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '✅ All employee user_id references are valid'
    ELSE '⚠️  Found ' || COUNT(*) || ' employee(s) with invalid user_id (user doesn''t exist)'
  END as "User ID Validity Check"
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
WHERE e.user_id IS NOT NULL AND u.id IS NULL;
\echo ''

-- Check for duplicate employee_ids
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '✅ No duplicate employee_ids found'
    ELSE '⚠️  Found duplicate employee_ids: ' || string_agg(employee_id || ' (' || count || ' occurrences)', ', ')
  END as "Duplicate Employee ID Check"
FROM (
  SELECT employee_id, COUNT(*) as count
  FROM employees
  GROUP BY employee_id
  HAVING COUNT(*) > 1
) duplicates;
\echo ''

-- Check for duplicate emails
SELECT 
  CASE 
    WHEN COUNT(*) = 0 THEN '✅ No duplicate emails found'
    ELSE '⚠️  Found duplicate emails: ' || string_agg(email || ' (' || count || ' occurrences)', ', ')
  END as "Duplicate Email Check"
FROM (
  SELECT email, COUNT(*) as count
  FROM employees
  GROUP BY email
  HAVING COUNT(*) > 1
) duplicates;
\echo ''

-- Check for missing required fields
SELECT 
  CASE 
    WHEN missing_count = 0 THEN '✅ All required fields are present'
    ELSE '⚠️  Found employees with missing required fields: ' || missing_details
  END as "Required Fields Check"
FROM (
  SELECT 
    COUNT(*) FILTER (WHERE full_name IS NULL OR full_name = '') as missing_name,
    COUNT(*) FILTER (WHERE email IS NULL OR email = '') as missing_email,
    COUNT(*) FILTER (WHERE employee_id IS NULL OR employee_id = '') as missing_employee_id
  FROM employees
) checks,
LATERAL (
  SELECT 
    (CASE WHEN checks.missing_name > 0 THEN 'Missing full_name: ' || checks.missing_name || '; ' ELSE '' END ||
     CASE WHEN checks.missing_email > 0 THEN 'Missing email: ' || checks.missing_email || '; ' ELSE '' END ||
     CASE WHEN checks.missing_employee_id > 0 THEN 'Missing employee_id: ' || checks.missing_employee_id ELSE '' END) as missing_details,
    (checks.missing_name + checks.missing_email + checks.missing_employee_id) as missing_count
) details;
\echo ''

-- Summary
\echo '================================================================================'
\echo '✅ Verification complete!'
SELECT 
  COUNT(*) as "Total Employees",
  COUNT(DISTINCT user_id) as "Unique User IDs",
  COUNT(DISTINCT email) as "Unique Emails",
  COUNT(DISTINCT employee_id) as "Unique Employee IDs"
FROM employees;
\echo '================================================================================'
