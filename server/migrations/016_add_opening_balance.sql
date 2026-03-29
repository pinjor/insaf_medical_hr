-- Migration: Add opening_balance field to leave_balances table
-- This migration adds the opening_balance field as required by SRS terminology
-- and migrates existing data from total_days

-- Add opening_balance column to leave_balances table
ALTER TABLE leave_balances 
ADD COLUMN IF NOT EXISTS opening_balance INTEGER;

-- Migrate existing data: set opening_balance = total_days
UPDATE leave_balances 
SET opening_balance = total_days 
WHERE opening_balance IS NULL;

-- Make opening_balance NOT NULL after migration
ALTER TABLE leave_balances 
ALTER COLUMN opening_balance SET NOT NULL;

-- Add a comment to document the relationship
COMMENT ON COLUMN leave_balances.opening_balance IS 'Opening balance for the year (same as total_days, added for SRS compliance)';
COMMENT ON COLUMN leave_balances.total_days IS 'Total days allocated for the year (same as opening_balance, kept for backward compatibility)';

-- Create a trigger to keep opening_balance and total_days in sync
CREATE OR REPLACE FUNCTION sync_opening_balance_and_total_days()
RETURNS TRIGGER AS $$
BEGIN
  -- If opening_balance is updated, update total_days
  IF TG_OP = 'UPDATE' AND NEW.opening_balance IS DISTINCT FROM OLD.opening_balance THEN
    NEW.total_days = NEW.opening_balance;
  -- If total_days is updated, update opening_balance
  ELSIF TG_OP = 'UPDATE' AND NEW.total_days IS DISTINCT FROM OLD.total_days THEN
    NEW.opening_balance = NEW.total_days;
  -- On INSERT, ensure both are set
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.opening_balance IS NULL AND NEW.total_days IS NOT NULL THEN
      NEW.opening_balance = NEW.total_days;
    ELSIF NEW.total_days IS NULL AND NEW.opening_balance IS NOT NULL THEN
      NEW.total_days = NEW.opening_balance;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to keep fields in sync
DROP TRIGGER IF EXISTS trigger_sync_opening_balance_and_total_days ON leave_balances;
CREATE TRIGGER trigger_sync_opening_balance_and_total_days
  BEFORE INSERT OR UPDATE ON leave_balances
  FOR EACH ROW
  EXECUTE FUNCTION sync_opening_balance_and_total_days();
