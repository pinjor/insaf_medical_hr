-- Biometric machine integration module

CREATE TABLE IF NOT EXISTS biometric_machines (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(150) NOT NULL,
  machine_code VARCHAR(50) NOT NULL UNIQUE,
  vendor VARCHAR(100) NOT NULL,
  integration_type VARCHAR(30) NOT NULL DEFAULT 'pull_api',
  base_url TEXT NOT NULL,
  logs_endpoint TEXT NOT NULL DEFAULT '/logs',
  auth_type VARCHAR(20) NOT NULL DEFAULT 'none',
  auth_username VARCHAR(150),
  auth_password TEXT,
  auth_token TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS biometric_employee_mappings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  machine_id UUID NOT NULL REFERENCES biometric_machines(id) ON DELETE CASCADE,
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  machine_user_id VARCHAR(100) NOT NULL,
  machine_user_name VARCHAR(255),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  UNIQUE (machine_id, machine_user_id),
  UNIQUE (machine_id, employee_id)
);

CREATE TABLE IF NOT EXISTS biometric_raw_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  machine_id UUID NOT NULL REFERENCES biometric_machines(id) ON DELETE CASCADE,
  machine_user_id VARCHAR(100) NOT NULL,
  punch_time TIMESTAMP WITH TIME ZONE NOT NULL,
  punch_type VARCHAR(10),
  external_log_id VARCHAR(255),
  raw_payload JSONB NOT NULL,
  processed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_bio_raw_machine_external
  ON biometric_raw_logs(machine_id, external_log_id)
  WHERE external_log_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS biometric_sync_runs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  machine_id UUID NOT NULL REFERENCES biometric_machines(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL,
  started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMP WITH TIME ZONE,
  records_fetched INT NOT NULL DEFAULT 0,
  records_inserted INT NOT NULL DEFAULT 0,
  error_message TEXT,
  triggered_by UUID REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_bio_mappings_employee ON biometric_employee_mappings(employee_id);
CREATE INDEX IF NOT EXISTS idx_bio_raw_machine_time ON biometric_raw_logs(machine_id, punch_time DESC);
CREATE INDEX IF NOT EXISTS idx_bio_sync_runs_machine ON biometric_sync_runs(machine_id, started_at DESC);
