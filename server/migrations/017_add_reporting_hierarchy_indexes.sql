-- Migration: Add indexes for reporting hierarchy performance
-- This migration adds indexes to support efficient queries for manager-employee relationships

-- Index for employees.manager_id to quickly find all reports of a manager
CREATE INDEX IF NOT EXISTS idx_employees_manager_id ON employees(manager_id) WHERE manager_id IS NOT NULL;

-- Index for leave_requests.approver_id to quickly find pending approvals for a manager
CREATE INDEX IF NOT EXISTS idx_leave_requests_approver_id ON leave_requests(approver_id) WHERE approver_id IS NOT NULL;

-- Index for expenses.approver_id to quickly find pending approvals for a manager
CREATE INDEX IF NOT EXISTS idx_expenses_approver_id ON expenses(approver_id) WHERE approver_id IS NOT NULL;

-- Composite index for leave requests: approver + status for efficient filtering
CREATE INDEX IF NOT EXISTS idx_leave_requests_approver_status ON leave_requests(approver_id, status) WHERE approver_id IS NOT NULL;

-- Composite index for expenses: approver + status for efficient filtering
CREATE INDEX IF NOT EXISTS idx_expenses_approver_status ON expenses(approver_id, status) WHERE approver_id IS NOT NULL;

-- Add constraint to prevent self-reporting (employee cannot be their own manager)
ALTER TABLE employees 
DROP CONSTRAINT IF EXISTS check_no_self_manager;

ALTER TABLE employees 
ADD CONSTRAINT check_no_self_manager 
CHECK (id != manager_id OR manager_id IS NULL);
