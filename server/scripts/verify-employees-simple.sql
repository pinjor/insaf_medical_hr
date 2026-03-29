-- Simple Employee Data Verification
-- Copy and paste these queries into your PostgreSQL client (pgAdmin, DBeaver, or psql)

-- ============================================================================
-- 1. BASIC CHECKS
-- ============================================================================

-- Check total employee count
SELECT 
    'Total Employees' as "Check",
    COUNT(*)::text as "Result"
FROM employees;

-- Check employees with user accounts
SELECT 
    'Employees with User Accounts' as "Check",
    COUNT(*)::text as "Result"
FROM employees e
INNER JOIN users u ON e.user_id = u.id;

-- ============================================================================
-- 2. VIEW ALL EMPLOYEES
-- ============================================================================

SELECT 
    e.employee_id as "Employee ID",
    e.full_name as "Name",
    e.email as "Email",
    COALESCE(e.department, 'N/A') as "Department",
    COALESCE(e.designation, 'N/A') as "Designation",
    e.status as "Status",
    e.join_date as "Join Date",
    CASE 
        WHEN u.id IS NOT NULL THEN 'Yes'
        ELSE 'No'
    END as "Has User Account",
    e.created_at as "Created At"
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
ORDER BY e.created_at DESC;

-- ============================================================================
-- 3. DATA INTEGRITY CHECKS
-- ============================================================================

-- Check for employees without user_id
SELECT 
    'Employees without User ID' as "Issue",
    COUNT(*)::text as "Count"
FROM employees 
WHERE user_id IS NULL;

-- Check for invalid user_id references
SELECT 
    'Invalid User ID References' as "Issue",
    COUNT(*)::text as "Count"
FROM employees e
LEFT JOIN users u ON e.user_id = u.id
WHERE e.user_id IS NOT NULL AND u.id IS NULL;

-- Check for duplicate employee_ids
SELECT 
    'Duplicate Employee IDs' as "Issue",
    COUNT(*)::text as "Count"
FROM (
    SELECT employee_id, COUNT(*) as cnt
    FROM employees
    GROUP BY employee_id
    HAVING COUNT(*) > 1
) duplicates;

-- Check for duplicate emails
SELECT 
    'Duplicate Emails' as "Issue",
    COUNT(*)::text as "Count"
FROM (
    SELECT email, COUNT(*) as cnt
    FROM employees
    GROUP BY email
    HAVING COUNT(*) > 1
) duplicates;

-- Check for missing required fields
SELECT 
    'Missing Full Name' as "Issue",
    COUNT(*)::text as "Count"
FROM employees 
WHERE full_name IS NULL OR full_name = '';

SELECT 
    'Missing Email' as "Issue",
    COUNT(*)::text as "Count"
FROM employees 
WHERE email IS NULL OR email = '';

SELECT 
    'Missing Employee ID' as "Issue",
    COUNT(*)::text as "Count"
FROM employees 
WHERE employee_id IS NULL OR employee_id = '';

-- ============================================================================
-- 4. SUMMARY STATISTICS
-- ============================================================================

SELECT 
    COUNT(*) as "Total Employees",
    COUNT(DISTINCT user_id) as "Unique User IDs",
    COUNT(DISTINCT email) as "Unique Emails",
    COUNT(DISTINCT employee_id) as "Unique Employee IDs",
    COUNT(DISTINCT department) as "Unique Departments",
    COUNT(*) FILTER (WHERE status = 'active') as "Active Employees",
    COUNT(*) FILTER (WHERE status = 'inactive') as "Inactive Employees",
    COUNT(*) FILTER (WHERE status = 'on-leave') as "On Leave Employees"
FROM employees;

-- ============================================================================
-- 5. RECENT EMPLOYEES (Last 10)
-- ============================================================================

SELECT 
    e.employee_id,
    e.full_name,
    e.email,
    e.department,
    e.status,
    e.created_at
FROM employees e
ORDER BY e.created_at DESC
LIMIT 10;
