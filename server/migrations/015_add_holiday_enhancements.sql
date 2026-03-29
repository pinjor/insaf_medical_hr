-- Migration: Add start_date, end_date, and notes to holidays table
-- This migration adds support for multi-day holidays and notes as required by SRS

-- Add start_date and end_date columns to holidays table
ALTER TABLE holidays 
ADD COLUMN IF NOT EXISTS start_date DATE,
ADD COLUMN IF NOT EXISTS end_date DATE;

-- Migrate existing data: set start_date and end_date to existing date
UPDATE holidays 
SET start_date = date, end_date = date 
WHERE start_date IS NULL OR end_date IS NULL;

-- Make start_date and end_date NOT NULL after migration
ALTER TABLE holidays 
ALTER COLUMN start_date SET NOT NULL,
ALTER COLUMN end_date SET NOT NULL;

-- Add notes column to holidays table
ALTER TABLE holidays 
ADD COLUMN IF NOT EXISTS notes TEXT;

-- Update the unique constraint to allow overlapping date ranges
-- Remove the old unique constraint on (date, year)
ALTER TABLE holidays DROP CONSTRAINT IF EXISTS holidays_date_year_key;

-- Add new unique constraint that allows date ranges
-- Note: We'll handle duplicate checking in application logic for date ranges
-- For now, we'll keep a unique constraint on (start_date, end_date, year) for exact matches
CREATE UNIQUE INDEX IF NOT EXISTS idx_holidays_date_range_year 
ON holidays(start_date, end_date, year) 
WHERE year IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_holidays_date_range_recurring 
ON holidays(start_date, end_date) 
WHERE is_recurring = true AND year IS NULL;

-- Add indexes for faster date range queries
CREATE INDEX IF NOT EXISTS idx_holidays_start_date ON holidays(start_date);
CREATE INDEX IF NOT EXISTS idx_holidays_end_date ON holidays(end_date);

-- Update the holiday check function to handle date ranges
CREATE OR REPLACE FUNCTION check_if_date_is_holiday(check_date DATE)
RETURNS BOOLEAN AS $$
DECLARE
  is_holiday BOOLEAN := false;
  check_year INTEGER;
  check_month INTEGER;
  check_day INTEGER;
BEGIN
  check_year := EXTRACT(YEAR FROM check_date);
  check_month := EXTRACT(MONTH FROM check_date);
  check_day := EXTRACT(DAY FROM check_date);
  
  -- Check for specific year holiday with date range
  SELECT EXISTS (
    SELECT 1 FROM holidays 
    WHERE is_active = true 
    AND check_date BETWEEN start_date AND end_date
    AND (
      (year = check_year AND is_recurring = false)
      OR (is_recurring = true AND year IS NULL)
    )
  ) INTO is_holiday;
  
  -- If not found, check for recurring holiday by month/day
  IF NOT is_holiday THEN
    SELECT EXISTS (
      SELECT 1 FROM holidays 
      WHERE is_active = true 
      AND is_recurring = true
      AND EXTRACT(MONTH FROM start_date) = check_month
      AND EXTRACT(DAY FROM start_date) <= check_day
      AND EXTRACT(DAY FROM end_date) >= check_day
    ) INTO is_holiday;
  END IF;
  
  RETURN is_holiday;
END;
$$ LANGUAGE plpgsql;
