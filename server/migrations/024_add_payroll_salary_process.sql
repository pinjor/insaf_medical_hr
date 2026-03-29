CREATE TABLE IF NOT EXISTS payroll_salary_processes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
  year INT NOT NULL CHECK (year >= 2000),
  payroll_type VARCHAR(20) NOT NULL DEFAULT 'provisional' CHECK (payroll_type IN ('provisional', 'final')),
  process_type VARCHAR(20) NOT NULL DEFAULT 'salary' CHECK (process_type IN ('salary', 'salary_plus_bonus', 'only_bonus')),
  basic NUMERIC(12,2) NOT NULL DEFAULT 0,
  allowance NUMERIC(12,2) NOT NULL DEFAULT 0,
  increment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  overtime NUMERIC(12,2) NOT NULL DEFAULT 0,
  bonus NUMERIC(12,2) NOT NULL DEFAULT 0,
  incentive NUMERIC(12,2) NOT NULL DEFAULT 0,
  provident_fund NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax NUMERIC(12,2) NOT NULL DEFAULT 0,
  gross_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  net_salary NUMERIC(12,2) NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'saved', 'approved')),
  created_by UUID REFERENCES users(id),
  approved_by UUID REFERENCES users(id),
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (employee_id, month, year, payroll_type)
);

CREATE INDEX IF NOT EXISTS idx_payroll_salary_process_emp ON payroll_salary_processes(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_salary_process_period ON payroll_salary_processes(month, year);

DROP TRIGGER IF EXISTS update_payroll_salary_processes_updated_at ON payroll_salary_processes;
CREATE TRIGGER update_payroll_salary_processes_updated_at BEFORE UPDATE ON payroll_salary_processes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
