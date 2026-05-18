-- Clear all payroll module data only. Does NOT touch employees, attendance, leave, etc.
-- Run against production only after backup: pg_dump …
-- Usage: psql -U … -d … -f server/scripts/clear_payroll_data.sql

BEGIN;

-- Runs cascade to payroll_run_items and payslips (FK ON DELETE CASCADE)
DELETE FROM payroll_runs;

DELETE FROM employee_salary_components;
DELETE FROM employee_salaries;

DELETE FROM payroll_salary_processes;

-- Custom/statutory component definitions; re-seed defaults below
DELETE FROM payroll_components;

-- Default components from migration 023 (needed for Payroll UI / new salary setup)
INSERT INTO payroll_components (name, description, type, calculation_type, value, is_statutory)
VALUES
  ('House Rent Allowance (HRA)', 'House rent allowance', 'earning', 'percentage', 20, false),
  ('Transport Allowance', 'Monthly transport allowance', 'earning', 'fixed', 3000, false),
  ('Medical Allowance', 'Monthly medical allowance', 'earning', 'fixed', 2000, false),
  ('Provident Fund (PF)', 'Employee provident fund contribution', 'deduction', 'percentage', 12, true),
  ('Income Tax (TDS)', 'Income tax deduction at source', 'deduction', 'percentage', 10, true),
  ('Employee State Insurance (ESI)', 'Employee state insurance contribution', 'deduction', 'percentage', 0.75, true),
  ('Professional Tax', 'Professional tax by state', 'deduction', 'fixed', 200, true)
ON CONFLICT (name) DO NOTHING;

COMMIT;
