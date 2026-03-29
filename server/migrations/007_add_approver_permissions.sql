-- Add approver permission fields to users table
ALTER TABLE users 
ADD COLUMN IF NOT EXISTS can_approve_leave BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS can_approve_expense BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS can_reconcile_attendance BOOLEAN DEFAULT false;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_can_approve_leave ON users(can_approve_leave) WHERE can_approve_leave = true;
CREATE INDEX IF NOT EXISTS idx_users_can_approve_expense ON users(can_approve_expense) WHERE can_approve_expense = true;

-- Grant default approval permissions to existing managers
UPDATE users 
SET can_approve_leave = true, 
    can_approve_expense = true,
    can_reconcile_attendance = true
WHERE role = 'manager';

-- Grant all permissions to admins
UPDATE users 
SET can_approve_leave = true, 
    can_approve_expense = true,
    can_reconcile_attendance = true
WHERE role = 'admin';
