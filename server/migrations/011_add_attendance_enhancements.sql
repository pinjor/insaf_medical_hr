-- Add late_minutes and early_leave_minutes to attendance
ALTER TABLE attendance 
ADD COLUMN IF NOT EXISTS late_minutes INTEGER,
ADD COLUMN IF NOT EXISTS early_leave_minutes INTEGER;

-- Add holiday and weekly-off status to attendance enum
DO $$
BEGIN
  -- Drop existing constraint
  ALTER TABLE attendance DROP CONSTRAINT IF EXISTS attendance_status_check;
  
  -- Add new constraint with holiday and weekly-off
  ALTER TABLE attendance 
  ADD CONSTRAINT attendance_status_check 
  CHECK (status IN ('present', 'absent', 'late', 'leave', 'half-day', 'early-leave', 'holiday', 'weekly-off'));
END $$;

-- Create index for faster shift lookups
CREATE INDEX IF NOT EXISTS idx_attendance_shift_id ON attendance(shift_id);
CREATE INDEX IF NOT EXISTS idx_attendance_employee_date ON attendance(employee_id, date);

-- Create function to automatically mark absent employees
CREATE OR REPLACE FUNCTION mark_absent_employees(target_date DATE DEFAULT CURRENT_DATE)
RETURNS INTEGER AS $$
DECLARE
  marked_count INTEGER := 0;
  emp_record RECORD;
BEGIN
  -- For each employee with a shift on target_date
  FOR emp_record IN
    SELECT DISTINCT s.employee_id, e.id
    FROM shifts s
    JOIN employees e ON s.employee_id = e.id
    WHERE s.shift_date = target_date
    AND s.status != 'cancelled'
    AND e.status = 'active'
  LOOP
    -- Check if attendance record exists
    IF NOT EXISTS (
      SELECT 1 FROM attendance 
      WHERE employee_id = emp_record.employee_id 
      AND date = target_date
    ) THEN
      -- Check if employee is on approved leave
      IF NOT EXISTS (
        SELECT 1 FROM leave_requests 
        WHERE employee_id = emp_record.employee_id
        AND target_date BETWEEN start_date AND end_date
        AND status = 'approved'
      ) THEN
        -- Check if date is holiday (using date range)
        IF NOT EXISTS (
          SELECT 1 FROM holidays 
          WHERE target_date BETWEEN start_date AND end_date
          AND is_active = true
          AND (
            (year = EXTRACT(YEAR FROM target_date) AND is_recurring = false)
            OR (is_recurring = true AND year IS NULL)
            OR (is_recurring = true AND EXTRACT(MONTH FROM start_date) = EXTRACT(MONTH FROM target_date) 
                AND EXTRACT(DAY FROM start_date) <= EXTRACT(DAY FROM target_date)
                AND EXTRACT(DAY FROM end_date) >= EXTRACT(DAY FROM target_date))
          )
        ) THEN
          -- Check if date is weekly off
          DECLARE
            day_of_week INTEGER;
            weekend_days INTEGER[];
          BEGIN
            day_of_week := EXTRACT(DOW FROM target_date);
            SELECT value->>'days' INTO weekend_days
            FROM settings 
            WHERE key = 'weekend_days';
            
            IF weekend_days IS NULL OR NOT (day_of_week = ANY(weekend_days)) THEN
              -- Mark as absent
              INSERT INTO attendance (employee_id, date, status, shift_id)
              SELECT emp_record.employee_id, target_date, 'absent', s.id
              FROM shifts s
              WHERE s.employee_id = emp_record.employee_id
              AND s.shift_date = target_date
              AND s.status != 'cancelled'
              LIMIT 1
              ON CONFLICT (employee_id, date) DO NOTHING;
              
              marked_count := marked_count + 1;
            END IF;
          END;
        END IF;
      END IF;
    END IF;
  END LOOP;
  
  RETURN marked_count;
END;
$$ LANGUAGE plpgsql;

-- Create function to mark holidays and weekly off
CREATE OR REPLACE FUNCTION mark_holidays_and_weekly_off(target_date DATE DEFAULT CURRENT_DATE)
RETURNS INTEGER AS $$
DECLARE
  marked_count INTEGER := 0;
  emp_record RECORD;
  day_of_week INTEGER;
  weekend_days INTEGER[];
  is_holiday BOOLEAN;
BEGIN
  -- Check if date is holiday (using date range)
  SELECT EXISTS (
    SELECT 1 FROM holidays 
    WHERE target_date BETWEEN start_date AND end_date
    AND is_active = true
    AND (
      (year = EXTRACT(YEAR FROM target_date) AND is_recurring = false)
      OR (is_recurring = true AND year IS NULL)
      OR (is_recurring = true AND EXTRACT(MONTH FROM start_date) = EXTRACT(MONTH FROM target_date) 
          AND EXTRACT(DAY FROM start_date) <= EXTRACT(DAY FROM target_date)
          AND EXTRACT(DAY FROM end_date) >= EXTRACT(DAY FROM target_date))
    )
  ) INTO is_holiday;
  
  -- Get weekend days
  SELECT COALESCE((value->>'days')::jsonb::int[], ARRAY[]::int[]) INTO weekend_days
  FROM settings 
  WHERE key = 'weekend_days';
  
  IF weekend_days IS NULL OR array_length(weekend_days, 1) IS NULL THEN
    weekend_days := ARRAY[0, 6]; -- Default: Sunday, Saturday
  END IF;
  
  day_of_week := EXTRACT(DOW FROM target_date);
  
  -- For each active employee
  FOR emp_record IN
    SELECT id FROM employees WHERE status = 'active'
  LOOP
    -- Check if not already marked (leave, present, etc.)
    IF NOT EXISTS (
      SELECT 1 FROM attendance 
      WHERE employee_id = emp_record.id 
      AND date = target_date
      AND status NOT IN ('holiday', 'weekly-off')
    ) THEN
      -- Check if not on leave
      IF NOT EXISTS (
        SELECT 1 FROM leave_requests 
        WHERE employee_id = emp_record.id
        AND target_date BETWEEN start_date AND end_date
        AND status = 'approved'
      ) THEN
        IF is_holiday THEN
          -- Mark as holiday
          INSERT INTO attendance (employee_id, date, status)
          VALUES (emp_record.id, target_date, 'holiday')
          ON CONFLICT (employee_id, date) 
          DO UPDATE SET status = 'holiday', updated_at = NOW();
          marked_count := marked_count + 1;
        ELSIF day_of_week = ANY(weekend_days) THEN
          -- Mark as weekly-off
          INSERT INTO attendance (employee_id, date, status)
          VALUES (emp_record.id, target_date, 'weekly-off')
          ON CONFLICT (employee_id, date) 
          DO UPDATE SET status = 'weekly-off', updated_at = NOW();
          marked_count := marked_count + 1;
        END IF;
      END IF;
    END IF;
  END LOOP;
  
  RETURN marked_count;
END;
$$ LANGUAGE plpgsql;
