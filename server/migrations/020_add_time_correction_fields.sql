-- Migration: Add Time Correction Fields to Attendance Correction Requests
-- Description: Add support for correcting clock-in and clock-out times

-- Add correction_type and corrected_time columns
ALTER TABLE attendance_correction_requests 
ADD COLUMN IF NOT EXISTS correction_type VARCHAR(20) DEFAULT 'status' CHECK (correction_type IN ('in_time', 'out_time', 'status')),
ADD COLUMN IF NOT EXISTS corrected_time TIME;

-- Update comment
COMMENT ON COLUMN attendance_correction_requests.correction_type IS 'Type of correction: in_time, out_time, or status';
COMMENT ON COLUMN attendance_correction_requests.corrected_time IS 'The corrected time for in_time or out_time corrections (format: HH:mm:ss)';
