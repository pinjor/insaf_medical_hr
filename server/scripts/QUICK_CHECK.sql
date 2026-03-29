-- ============================================================================
-- QUICK EMPLOYEE DATA CHECK
-- Copy and paste this entire file into your SQL client
-- ============================================================================

\echo '========================================'
\echo 'EMPLOYEE DATA VERIFICATION'
\echo '========================================'
\echo ''

-- 1. TOTAL COUNT
\echo '1. Total Employees:'
SELECT COUNT(*) as count FROM employees;
\echo ''

-- 2. EMPLOYEES WITH USER ACCOUNTS
\echo '2. Employees with User Accounts:'
SELECT COUNT(*) as count 
FROM employees e
INNER JOIN users u ON e.user_id = u.id;
\echo ''

-- 3. STATUS BREAKDOWN
\echo '3. Status Breakdown:'
SELECT 
    status,
    COUNT(*) as count
FROM employees
GROUP BY status
ORDER BY count DESC;
\echo ''

-- 4. ALL EMPLOYEES (Last 20)
\echo '4. Recent Employees (Last 20):'
SELECT 
    employee_id,
    full_name,
    email,
    department,
    status,
    TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') as created
FROM employees
ORDER BY created_at DESC
LIMIT 20;
\echo ''

-- 5. ISSUES CHECK
\echo '5. Potential Issues:'
\echo ''

\echo '   a) Employees without User Accounts:'
SELECT COUNT(*) as count
FROM employees
WHERE user_id IS NULL;
\echo ''

\echo '   b) Duplicate Employee IDs:'
SELECT COUNT(*) as count
FROM (
    SELECT employee_id
    FROM employees
    GROUP BY employee_id
    HAVING COUNT(*) > 1
) duplicates;
\echo ''

\echo '   c) Duplicate Emails:'
SELECT COUNT(*) as count
FROM (
    SELECT email
    FROM employees
    GROUP BY email
    HAVING COUNT(*) > 1
) duplicates;
\echo ''

\echo '   d) Missing Required Fields:'
SELECT 
    COUNT(*) FILTER (WHERE full_name IS NULL OR full_name = '') as missing_name,
    COUNT(*) FILTER (WHERE email IS NULL OR email = '') as missing_email,
    COUNT(*) FILTER (WHERE employee_id IS NULL OR employee_id = '') as missing_employee_id
FROM employees;
\echo ''

-- 6. SUMMARY
\echo '========================================'
\echo 'SUMMARY'
\echo '========================================'
SELECT 
    COUNT(*) as "Total Employees",
    COUNT(DISTINCT user_id) as "Unique User IDs",
    COUNT(DISTINCT email) as "Unique Emails",
    COUNT(DISTINCT employee_id) as "Unique Employee IDs",
    COUNT(DISTINCT department) as "Departments",
    MIN(created_at) as "First Created",
    MAX(created_at) as "Last Created"
FROM employees;
\echo ''

\echo '========================================'
\echo 'VERIFICATION COMPLETE'
\echo '========================================'
