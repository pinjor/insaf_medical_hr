-- Update avatar column to support image URLs or base64 data
ALTER TABLE employees ALTER COLUMN avatar TYPE TEXT;
