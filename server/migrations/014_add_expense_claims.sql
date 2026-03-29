-- Create expense_claims table
CREATE TABLE IF NOT EXISTS expense_claims (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
  claim_title VARCHAR(255) NOT NULL,
  trip_start_date DATE,
  trip_end_date DATE,
  status VARCHAR(20) DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'pending', 'approved', 'rejected', 'paid')),
  approver_id UUID REFERENCES employees(id),
  approval_comments TEXT,
  rejection_reason TEXT,
  total_amount DECIMAL(12, 2) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add claim_id to expenses table
ALTER TABLE expenses 
ADD COLUMN IF NOT EXISTS claim_id UUID REFERENCES expense_claims(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS item_status VARCHAR(20) DEFAULT 'pending' CHECK (item_status IN ('pending', 'approved', 'rejected')),
ADD COLUMN IF NOT EXISTS approval_comments TEXT;

-- Update expenses status enum to include draft and submitted
DO $$
BEGIN
  -- Drop existing constraint
  ALTER TABLE expenses DROP CONSTRAINT IF EXISTS expenses_status_check;
  
  -- Add new constraint with draft and submitted
  ALTER TABLE expenses 
  ADD CONSTRAINT expenses_status_check 
  CHECK (status IN ('draft', 'submitted', 'pending', 'approved', 'rejected', 'paid'));
END $$;

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_expense_claims_employee ON expense_claims(employee_id);
CREATE INDEX IF NOT EXISTS idx_expense_claims_status ON expense_claims(status);
CREATE INDEX IF NOT EXISTS idx_expenses_claim_id ON expenses(claim_id);
CREATE INDEX IF NOT EXISTS idx_expenses_item_status ON expenses(item_status);
