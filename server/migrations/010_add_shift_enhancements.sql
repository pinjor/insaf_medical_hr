-- Add expected working hours and break duration to shift_templates
ALTER TABLE shift_templates 
ADD COLUMN IF NOT EXISTS expected_working_hours DECIMAL(5,2),
ADD COLUMN IF NOT EXISTS break_duration_minutes INTEGER DEFAULT 0;

-- Add default shift to employees
ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS default_shift_template_id UUID REFERENCES shift_templates(id);

-- Add special shift flags to shifts
ALTER TABLE shifts 
ADD COLUMN IF NOT EXISTS is_special_shift BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS special_reason VARCHAR(100); -- 'holiday', 'weekend', etc.

-- Add early leave margin to settings (update existing work_hours)
UPDATE settings 
SET value = jsonb_set(
  value,
  '{earlyLeaveMargin}',
  '15'::jsonb
)
WHERE key = 'work_hours' AND value->>'earlyLeaveMargin' IS NULL;

-- Add partial leave support to leave_requests
ALTER TABLE leave_requests 
ADD COLUMN IF NOT EXISTS is_partial BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS partial_hours DECIMAL(5,2),
ADD COLUMN IF NOT EXISTS partial_start_time TIME,
ADD COLUMN IF NOT EXISTS partial_end_time TIME;

-- Add early-leave status to attendance (if not exists, update check constraint)
-- Note: This requires dropping and recreating the constraint
DO $$
BEGIN
  -- Check if 'early-leave' is in the constraint
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'attendance_status_check' 
    AND pg_get_constraintdef(oid) LIKE '%early-leave%'
  ) THEN
    -- Drop existing constraint
    ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_status_check;
    
    -- Add new constraint with early-leave
    ALTER TABLE attendance 
    ADD CONSTRAINT attendance_status_check 
    CHECK (status IN ('present', 'absent', 'late', 'leave', 'half-day', 'early-leave'));
  END IF;
END $$;

-- Create function to calculate expected working hours
CREATE OR REPLACE FUNCTION calculate_expected_hours(
  start_time TIME,
  end_time TIME,
  break_minutes INTEGER DEFAULT 0
) RETURNS DECIMAL(5,2) AS $$
DECLARE
  start_minutes INTEGER;
  end_minutes INTEGER;
  total_minutes INTEGER;
  hours DECIMAL(5,2);
BEGIN
  -- Convert times to minutes
  start_minutes := EXTRACT(HOUR FROM start_time) * 60 + EXTRACT(MINUTE FROM start_time);
  end_minutes := EXTRACT(HOUR FROM end_time) * 60 + EXTRACT(MINUTE FROM end_time);
  
  -- Handle overnight shifts (end < start)
  IF end_minutes <= start_minutes THEN
    end_minutes := end_minutes + (24 * 60); -- Add 24 hours
  END IF;
  
  -- Calculate total minutes (subtract break)
  total_minutes := end_minutes - start_minutes - break_minutes;
  
  -- Convert to hours (round to 2 decimals)
  hours := ROUND(total_minutes / 60.0, 2);
  
  RETURN hours;
END;
$$ LANGUAGE plpgsql;

-- Update existing shift templates with calculated expected hours
UPDATE shift_templates 
SET expected_working_hours = calculate_expected_hours(start_time, end_time, break_duration_minutes)
WHERE expected_working_hours IS NULL;

-- Create trigger to auto-calculate expected hours when template is created/updated
CREATE OR REPLACE FUNCTION update_shift_template_expected_hours()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.start_time IS NOT NULL AND NEW.end_time IS NOT NULL THEN
    NEW.expected_working_hours := calculate_expected_hours(
      NEW.start_time, 
      NEW.end_time, 
      COALESCE(NEW.break_duration_minutes, 0)
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_expected_hours
BEFORE INSERT OR UPDATE OF start_time, end_time, break_duration_minutes ON shift_templates
FOR EACH ROW EXECUTE FUNCTION update_shift_template_expected_hours();

-- Create index for faster shift lookups
CREATE INDEX IF NOT EXISTS idx_shifts_template_date ON shifts(shift_template_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_shifts_employee_date ON shifts(employee_id, shift_date);
CREATE INDEX IF NOT EXISTS idx_shifts_special ON shifts(is_special_shift, special_reason);
