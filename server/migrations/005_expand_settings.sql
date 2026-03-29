-- Migration: Expand settings table with more configuration options

-- Insert default system settings if they don't exist
INSERT INTO settings (key, value, category, description) VALUES
  ('organization', '{"name": "Workforce Suite", "address": "", "phone": "", "email": ""}', 'system', 'Organization information'),
  ('work_hours', '{"start_time": "09:00", "end_time": "17:00", "working_days": [1,2,3,4,5]}', 'system', 'Default work hours configuration'),
  ('leave_policy', '{"max_annual_leave": 20, "max_sick_leave": 10, "carry_forward_enabled": true}', 'leave', 'Leave policy settings'),
  ('attendance_policy', '{"late_threshold_minutes": 15, "require_gps": false, "allow_remote": true}', 'attendance', 'Attendance policy settings'),
  ('expense_policy', '{"max_receipt_size_mb": 5, "require_receipt": true, "auto_approve_limit": 1000}', 'expense', 'Expense policy settings'),
  ('notifications', '{"email_enabled": true, "sms_enabled": false, "push_enabled": false}', 'notifications', 'Notification preferences'),
  ('security', '{"password_min_length": 8, "require_uppercase": false, "require_numbers": false, "session_timeout_minutes": 60}', 'security', 'Security settings'),
  ('integrations', '{"email_provider": "smtp", "storage_provider": "local"}', 'integrations', 'Third-party integrations')
ON CONFLICT (key) DO NOTHING;
