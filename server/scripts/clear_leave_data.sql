-- Clear Leave Management *transactional* data only (requests, approvals, balances).
-- Does NOT delete leave_types: types and their limits stay as configured in the app
-- (Leave Management + Settings → Leave policy). Re-create or adjust balances after
-- aligning types with settings, e.g. run server/scripts/create-missing-leave-balances.ts
-- or your admin workflow.
-- Does NOT touch: employees, attendance, settings rows, users, payroll, expenses.
-- Run after backup. Usage: psql … -f server/scripts/clear_leave_data.sql

BEGIN;

DELETE FROM leave_approvals;
DELETE FROM leave_requests;
DELETE FROM leave_balances;

COMMIT;
