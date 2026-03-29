-- Convert employees.employee_id to numeric-only and enforce constraint

-- 1) Strip all non-digits from existing employee_id values
UPDATE employees
SET employee_id = regexp_replace(employee_id, '\D', '', 'g')
WHERE employee_id IS NOT NULL;

-- 2) Ensure no NULL or empty values remain; fill from a sequence if needed
CREATE SEQUENCE IF NOT EXISTS employees_employee_id_seq START 100000;

UPDATE employees
SET employee_id = nextval('employees_employee_id_seq')::text
WHERE employee_id IS NULL OR employee_id = '';

-- 3) Add a CHECK constraint to enforce numeric-only employee_id
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM information_schema.table_constraints
    WHERE table_name = 'employees'
      AND constraint_name = 'employees_employee_id_numeric_chk'
  ) THEN
    ALTER TABLE employees
      ADD CONSTRAINT employees_employee_id_numeric_chk
      CHECK (employee_id ~ '^[0-9]+$');
  END IF;
END $$;

