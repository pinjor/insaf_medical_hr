-- Monthly-only payroll bonuses (e.g. festival bonus) — not tied to permanent employee salary profile

ALTER TABLE payroll_components
  ADD COLUMN IF NOT EXISTS scope VARCHAR(20) NOT NULL DEFAULT 'recurring'
    CHECK (scope IN ('recurring', 'monthly'));

ALTER TABLE payroll_components
  ADD COLUMN IF NOT EXISTS percentage_base VARCHAR(10) NOT NULL DEFAULT 'basic'
    CHECK (percentage_base IN ('basic', 'gross'));

CREATE TABLE IF NOT EXISTS payroll_monthly_batches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_name VARCHAR(200) NOT NULL,
  year INT NOT NULL CHECK (year >= 2000),
  month INT NOT NULL CHECK (month BETWEEN 1 AND 12),
  component_id UUID NOT NULL REFERENCES payroll_components(id) ON DELETE CASCADE,
  calculation_type VARCHAR(20) NOT NULL CHECK (calculation_type IN ('fixed', 'percentage')),
  value NUMERIC(12,2) NOT NULL DEFAULT 0,
  percentage_base VARCHAR(10) NOT NULL DEFAULT 'basic' CHECK (percentage_base IN ('basic', 'gross')),
  notes TEXT,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payroll_monthly_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  batch_id UUID NOT NULL REFERENCES payroll_monthly_batches(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_payroll_monthly_batches_period
  ON payroll_monthly_batches(year, month);

CREATE INDEX IF NOT EXISTS idx_payroll_monthly_assignments_employee
  ON payroll_monthly_assignments(employee_id);

CREATE INDEX IF NOT EXISTS idx_payroll_monthly_assignments_batch
  ON payroll_monthly_assignments(batch_id);
