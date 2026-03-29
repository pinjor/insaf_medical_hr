-- Add date and shift_id to attendance_reconciliations
ALTER TABLE attendance_reconciliations 
ADD COLUMN IF NOT EXISTS date DATE,
ADD COLUMN IF NOT EXISTS shift_id UUID REFERENCES shifts(id);

-- Populate date from attendance
UPDATE attendance_reconciliations ar
SET date = a.date
FROM attendance a
WHERE ar.attendance_id = a.id AND ar.date IS NULL;

-- Populate shift_id from attendance
UPDATE attendance_reconciliations ar
SET shift_id = a.shift_id
FROM attendance a
WHERE ar.attendance_id = a.id AND ar.shift_id IS NULL;

-- Add attachment support
ALTER TABLE attendance_reconciliations 
ADD COLUMN IF NOT EXISTS attachment_url TEXT,
ADD COLUMN IF NOT EXISTS attachment_file_id UUID;
-- Note: attachment_file_id can reference files table if it exists, otherwise just use attachment_url

-- Create index for faster date lookups
CREATE INDEX IF NOT EXISTS idx_attendance_reconciliations_date ON attendance_reconciliations(date);
CREATE INDEX IF NOT EXISTS idx_attendance_reconciliations_shift ON attendance_reconciliations(shift_id);
