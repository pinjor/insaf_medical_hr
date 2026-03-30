-- Attendance toggle and aggregates for payroll
ALTER TABLE IF EXISTS payroll_runs
  ADD COLUMN IF NOT EXISTS include_attendance BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE IF EXISTS payroll_run_items
  ADD COLUMN IF NOT EXISTS working_days INT,
  ADD COLUMN IF NOT EXISTS present_days INT,
  ADD COLUMN IF NOT EXISTS overtime_hours NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS overtime_earnings NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS leave_deductions NUMERIC(12,2);

-- No backfill required other than defaults; existing runs will have include_attendance = false

