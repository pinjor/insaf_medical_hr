-- Create settings table for organization configuration
CREATE TABLE IF NOT EXISTS settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key VARCHAR(255) UNIQUE NOT NULL,
  value JSONB NOT NULL,
  category VARCHAR(100) NOT NULL,
  description TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_settings_key ON settings(key);
CREATE INDEX IF NOT EXISTS idx_settings_category ON settings(category);

-- Create trigger for updated_at
CREATE TRIGGER update_settings_updated_at BEFORE UPDATE ON settings
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default settings
INSERT INTO settings (key, value, category, description) VALUES
  ('organization', '{"name": "Workforce Management System", "timezone": "Asia/Dhaka", "address": "Dhaka, Bangladesh", "phone": "+880-1712-345678", "email": "admin@workforce.com"}'::jsonb, 'organization', 'Organization information'),
  ('work_hours', '{"workStart": "09:00", "workEnd": "17:00", "lateGracePeriod": 15, "requireLocation": false, "autoClockOut": true, "saturdayWork": false, "sundayWork": false}'::jsonb, 'work_hours', 'Work hours configuration'),
  ('leave', '{"annualLeaveDays": 20, "sickLeaveDays": 10, "personalLeaveDays": 5, "maxCarryForward": 5, "multiLevelApproval": true}'::jsonb, 'leave', 'Leave policy configuration')
ON CONFLICT (key) DO NOTHING;
