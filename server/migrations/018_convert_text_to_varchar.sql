-- Convert TEXT columns to VARCHAR to avoid type conflicts
-- Change approval_comments and rejection_reason from TEXT to VARCHAR(1000)

ALTER TABLE expenses 
ALTER COLUMN approval_comments TYPE VARCHAR(1000),
ALTER COLUMN rejection_reason TYPE VARCHAR(1000);

-- Also update expense_claims table if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'expense_claims') THEN
    ALTER TABLE expense_claims 
    ALTER COLUMN approval_comments TYPE VARCHAR(1000),
    ALTER COLUMN rejection_reason TYPE VARCHAR(1000);
  END IF;
END $$;
