-- Create leave_approvals table for multi-level approval
CREATE TABLE IF NOT EXISTS leave_approvals (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  leave_request_id UUID REFERENCES leave_requests(id) ON DELETE CASCADE,
  approver_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  approver_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  approval_level INTEGER NOT NULL DEFAULT 1,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
  comments TEXT,
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(leave_request_id, approver_id, approval_level)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_leave_approvals_request ON leave_approvals(leave_request_id);
CREATE INDEX IF NOT EXISTS idx_leave_approvals_approver ON leave_approvals(approver_id);
CREATE INDEX IF NOT EXISTS idx_leave_approvals_status ON leave_approvals(status);

-- Add approval_required_levels to leave_requests to track how many levels needed
ALTER TABLE leave_requests 
ADD COLUMN IF NOT EXISTS approval_required_levels INTEGER DEFAULT 1,
ADD COLUMN IF NOT EXISTS current_approval_level INTEGER DEFAULT 0;

-- Create attendance_reconciliations table
CREATE TABLE IF NOT EXISTS attendance_reconciliations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  attendance_id UUID REFERENCES attendance(id) ON DELETE CASCADE,
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  reconciled_by UUID REFERENCES employees(id),
  reconciled_by_user_id UUID REFERENCES users(id),
  reason TEXT NOT NULL,
  old_clock_in TIMESTAMP WITH TIME ZONE,
  new_clock_in TIMESTAMP WITH TIME ZONE,
  old_clock_out TIMESTAMP WITH TIME ZONE,
  new_clock_out TIMESTAMP WITH TIME ZONE,
  old_hours_worked DECIMAL(5, 2),
  new_hours_worked DECIMAL(5, 2),
  old_status VARCHAR(20),
  new_status VARCHAR(20),
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  approver_id UUID REFERENCES employees(id),
  approver_user_id UUID REFERENCES users(id),
  approval_comments TEXT,
  approved_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_attendance_reconciliations_attendance ON attendance_reconciliations(attendance_id);
CREATE INDEX IF NOT EXISTS idx_attendance_reconciliations_employee ON attendance_reconciliations(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_reconciliations_status ON attendance_reconciliations(status);
