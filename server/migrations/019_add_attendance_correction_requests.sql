-- Migration: Add Attendance Correction Requests System
-- Description: Allows employees to request attendance corrections and managers to approve them

-- Create attendance_correction_requests table
CREATE TABLE IF NOT EXISTS attendance_correction_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  attendance_id UUID REFERENCES attendance(id) ON DELETE CASCADE,
  request_date DATE NOT NULL,
  current_status VARCHAR(50) NOT NULL,
  requested_status VARCHAR(50) NOT NULL,
  reason TEXT NOT NULL,
  supporting_notes TEXT,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by UUID REFERENCES employees(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_attendance_correction_employee ON attendance_correction_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_attendance_correction_status ON attendance_correction_requests(status);
CREATE INDEX IF NOT EXISTS idx_attendance_correction_date ON attendance_correction_requests(request_date);
CREATE INDEX IF NOT EXISTS idx_attendance_correction_attendance ON attendance_correction_requests(attendance_id);

-- Update attendance table to track adjustments
ALTER TABLE attendance 
ADD COLUMN IF NOT EXISTS is_adjusted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS adjusted_by UUID REFERENCES employees(id),
ADD COLUMN IF NOT EXISTS adjusted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS correction_request_id UUID REFERENCES attendance_correction_requests(id);

-- Create index for adjusted records
CREATE INDEX IF NOT EXISTS idx_attendance_is_adjusted ON attendance(is_adjusted);

-- Add comment to table
COMMENT ON TABLE attendance_correction_requests IS 'Stores requests from employees to correct their attendance records';
COMMENT ON COLUMN attendance_correction_requests.current_status IS 'The current status in the attendance record (e.g., late, absent)';
COMMENT ON COLUMN attendance_correction_requests.requested_status IS 'The status the employee wants to change to (e.g., present, on-time)';
COMMENT ON COLUMN attendance_correction_requests.status IS 'Request status: pending, approved, rejected, or cancelled';
COMMENT ON COLUMN attendance.is_adjusted IS 'Indicates if this attendance record was adjusted via a correction request';
