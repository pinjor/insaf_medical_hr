-- Add attachment support to leave_requests
ALTER TABLE leave_requests 
ADD COLUMN IF NOT EXISTS attachment_url TEXT,
ADD COLUMN IF NOT EXISTS attachment_file_id UUID;

-- Note: attachment_file_id references files table if it exists, otherwise just use attachment_url
