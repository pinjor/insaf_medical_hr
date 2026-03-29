-- Create employee_approvers table for per-employee approver assignment
CREATE TABLE IF NOT EXISTS employee_approvers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  approver_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  can_approve_leave BOOLEAN DEFAULT false,
  can_approve_expense BOOLEAN DEFAULT false,
  can_reconcile_attendance BOOLEAN DEFAULT false,
  approval_level INTEGER DEFAULT 1 CHECK (approval_level >= 1 AND approval_level <= 3),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(employee_id, approver_id, approval_level)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_employee_approvers_employee ON employee_approvers(employee_id);
CREATE INDEX IF NOT EXISTS idx_employee_approvers_approver ON employee_approvers(approver_id);
CREATE INDEX IF NOT EXISTS idx_employee_approvers_level ON employee_approvers(approval_level);

-- Create departments table
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create designations table
CREATE TABLE IF NOT EXISTS designations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(name, department_id)
);

-- Create index for designations
CREATE INDEX IF NOT EXISTS idx_designations_department ON designations(department_id);

-- Create holidays table
CREATE TABLE IF NOT EXISTS holidays (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  date DATE NOT NULL,
  is_recurring BOOLEAN DEFAULT false,
  year INTEGER,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(date, year)
);

-- Create index for holidays
CREATE INDEX IF NOT EXISTS idx_holidays_date ON holidays(date);
CREATE INDEX IF NOT EXISTS idx_holidays_year ON holidays(year);

-- Add weekend configuration to settings (if not exists)
INSERT INTO settings (key, value, category, description)
VALUES (
  'weekend_days',
  '{"days": [0, 6]}'::jsonb,
  'work_hours',
  'Weekend days configuration (0=Sunday, 6=Saturday)'
) ON CONFLICT (key) DO NOTHING;

-- Add requires_attachment to expense_categories
ALTER TABLE expense_categories 
ADD COLUMN IF NOT EXISTS requires_attachment BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- Add updated_at trigger for new tables
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_employee_approvers_updated_at BEFORE UPDATE ON employee_approvers
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_designations_updated_at BEFORE UPDATE ON designations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_holidays_updated_at BEFORE UPDATE ON holidays
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
