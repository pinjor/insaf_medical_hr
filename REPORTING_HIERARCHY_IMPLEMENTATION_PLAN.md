# Reporting Hierarchy Implementation Plan

## Overview
Implement a manager-employee reporting relationship system where employee requests (leave, expenses) are automatically routed to their reporting manager for approval.

## Current State Analysis

### ✅ Already Implemented
1. **Database Schema**: 
   - `employees` table has `manager_id` column (UUID, references employees.id)
   - `leave_requests` table has `approver_id` column
   - `expenses` table has `approver_id` column

2. **Existing Features**:
   - Employee creation/editing
   - Leave request creation
   - Expense claim creation
   - Approval workflows exist but don't auto-route to managers

### ❌ Missing Features
1. UI to assign/select reporting manager when creating/editing employees
2. Auto-routing logic to set approver_id based on manager_id
3. Display of reporting manager in employee profile
4. Manager dashboard showing pending approvals from their direct reports
5. Notification system for managers when requests are submitted

---

## Implementation Plan

### Phase 1: Database & Backend Updates

#### 1.1 Verify Database Schema
- ✅ `manager_id` already exists in `employees` table
- ✅ `approver_id` exists in `leave_requests` and `expenses` tables
- **Action**: Verify indexes exist for performance
  ```sql
  CREATE INDEX IF NOT EXISTS idx_employees_manager_id ON employees(manager_id);
  CREATE INDEX IF NOT EXISTS idx_leave_requests_approver_id ON leave_requests(approver_id);
  CREATE INDEX IF NOT EXISTS idx_expenses_approver_id ON expenses(approver_id);
  ```

#### 1.2 Backend API Updates

**File: `server/routes/employees.ts`**
- Update `POST /employees` to accept `manager_id` in request body
- Update `PUT /employees/:id` to allow updating `manager_id`
- Add validation to prevent circular references (employee can't be their own manager)
- Add validation to prevent deep nesting issues

**File: `server/routes/leave.ts`**
- Modify `POST /leave/requests` endpoint:
  - When creating a leave request, automatically set `approver_id` to the employee's `manager_id`
  - If employee has no manager, set approver_id to null (admin approval required)
  - Return error if manager doesn't exist or is inactive

**File: `server/routes/expenses.ts`**
- Modify `POST /expenses` endpoint:
  - Automatically set `approver_id` to the employee's `manager_id`
  - Handle cases where manager doesn't exist

**File: `server/routes/employees.ts` (New Endpoint)**
- Add `GET /employees/:id/reports` - Get all direct reports of an employee
- Add `GET /employees/:id/manager` - Get manager information for an employee

#### 1.3 Backend Helper Functions

**File: `server/services/approval.ts` (New)**
```typescript
// Helper functions for approval routing
export const getApproverForEmployee = async (employeeId: string) => {
  // Get employee's manager_id
  // Return manager_id or null
}

export const validateManagerChain = async (employeeId: string, managerId: string) => {
  // Prevent circular references
  // Prevent employee from being their own manager
  // Prevent deep nesting (optional: max depth check)
}
```

---

### Phase 2: Frontend UI Updates

#### 2.1 Employee Form Updates

**File: `src/components/employees/AddEmployeeDialog.tsx`**
- Add "Reporting Manager" dropdown field
- Fetch list of active employees (excluding current employee if editing)
- Display manager name and department
- Allow clearing manager assignment
- Add validation schema update

**File: `src/components/employees/EditEmployeeDialog.tsx`** (if exists)
- Same updates as AddEmployeeDialog

**File: `src/services/employees.ts`**
- Update `Employee` interface to include `manager_id` and `manager` (populated)
- Update create/update methods to include `manager_id`

#### 2.2 Employee Profile Display

**File: `src/components/employee/PersonalInfo.tsx`**
- Add "Reporting Manager" section
- Display manager name, email, department
- Link to manager's profile
- Show "No Manager Assigned" if manager_id is null

**File: `src/components/employee/ReportingStructure.tsx` (New)**
- Display organizational hierarchy
- Show direct reports (employees reporting to this employee)
- Visual tree/graph representation (optional)

#### 2.3 Employee List Updates

**File: `src/pages/Employees.tsx`**
- Add "Manager" column in list view
- Add manager filter option
- Show manager name in employee cards
- Add "View Reports" button for managers

---

### Phase 3: Approval Workflow Updates

#### 3.1 Leave Request Creation

**File: `src/services/leave.ts`**
- Update `createRequest` to automatically include manager_id (backend handles this)
- No frontend changes needed if backend auto-routes

**File: `src/pages/Leave.tsx`**
- Update pending requests display to show "Awaiting Manager Approval"
- Filter requests by approver_id for managers
- Show "My Team's Requests" section for managers

#### 3.2 Expense Request Creation

**File: `src/services/expenses.ts`**
- Similar updates as leave requests

**File: `src/pages/Expenses.tsx`**
- Similar updates as Leave page

#### 3.3 Manager Dashboard

**File: `src/pages/ManagerDashboard.tsx` (New)**
- Show pending approvals count
- List of pending leave requests from direct reports
- List of pending expense claims from direct reports
- Quick approve/reject actions
- Statistics: Team size, pending requests, etc.

**File: `src/components/dashboard/PendingApprovals.tsx` (New)**
- Reusable component showing pending approvals
- Can be used in main dashboard for managers

---

### Phase 4: Notifications & Alerts

#### 4.1 Backend Notification Service

**File: `server/services/notifications.ts` (New or Update)**
- Send notification to manager when:
  - Employee submits leave request
  - Employee submits expense claim
- Notification types: email, in-app (if implemented)

#### 4.2 Frontend Notification Display

**File: `src/components/notifications/ApprovalNotification.tsx` (New)**
- Display pending approval notifications
- Link to approval page
- Mark as read functionality

---

### Phase 5: Advanced Features (Optional)

#### 5.1 Multi-Level Approval
- Support for multiple approval levels
- Chain of command (Manager → Senior Manager → HR)
- Already partially implemented in leave_requests table (approval_required_levels)

#### 5.2 Delegation
- Allow managers to delegate approval authority
- Temporary delegation during manager's leave

#### 5.3 Reporting Hierarchy Visualization
- Organizational chart
- Tree view of reporting structure
- Department-wise hierarchy

---

## Implementation Steps (Priority Order)

### Step 1: Backend - Auto-Route Approvals (HIGH PRIORITY)
1. Update `POST /leave/requests` to auto-set approver_id
2. Update `POST /expenses` to auto-set approver_id
3. Add validation for manager existence
4. Test with sample data

### Step 2: Frontend - Manager Selection in Employee Form (HIGH PRIORITY)
1. Add manager dropdown to AddEmployeeDialog
2. Add manager dropdown to EditEmployeeDialog
3. Update employee service interfaces
4. Test employee creation/editing with manager assignment

### Step 3: Frontend - Display Manager in Profile (MEDIUM PRIORITY)
1. Update PersonalInfo component
2. Fetch manager details in employee query
3. Display manager information
4. Add link to manager profile

### Step 4: Frontend - Manager Dashboard (MEDIUM PRIORITY)
1. Create ManagerDashboard component
2. Create PendingApprovals component
3. Add route for manager dashboard
4. Filter leave/expense requests by approver_id

### Step 5: Backend - Helper Endpoints (LOW PRIORITY)
1. Add GET /employees/:id/reports endpoint
2. Add GET /employees/:id/manager endpoint
3. Add validation for circular references

### Step 6: Frontend - Reporting Structure Display (LOW PRIORITY)
1. Create ReportingStructure component
2. Display direct reports
3. Add organizational chart (optional)

---

## Database Migration (if needed)

```sql
-- Migration: Add indexes for performance
-- File: server/migrations/XXX_add_reporting_hierarchy_indexes.sql

CREATE INDEX IF NOT EXISTS idx_employees_manager_id ON employees(manager_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_approver_id ON leave_requests(approver_id);
CREATE INDEX IF NOT EXISTS idx_expenses_approver_id ON expenses(approver_id);

-- Add constraint to prevent self-reporting (optional)
ALTER TABLE employees 
ADD CONSTRAINT check_no_self_manager 
CHECK (id != manager_id OR manager_id IS NULL);
```

---

## Testing Checklist

### Backend Tests
- [ ] Employee can be assigned a manager
- [ ] Employee cannot be their own manager
- [ ] Leave request automatically routes to manager
- [ ] Expense claim automatically routes to manager
- [ ] Request fails if manager doesn't exist
- [ ] Manager can approve/reject requests
- [ ] Non-manager cannot approve requests not assigned to them

### Frontend Tests
- [ ] Manager dropdown appears in employee form
- [ ] Manager can be selected and saved
- [ ] Manager information displays in employee profile
- [ ] Manager dashboard shows pending approvals
- [ ] Leave/expense requests show correct approver
- [ ] Manager can approve/reject from dashboard

### Edge Cases
- [ ] Employee with no manager (admin approval)
- [ ] Manager is inactive (fallback to admin)
- [ ] Manager is deleted (set approver_id to null)
- [ ] Circular reference prevention
- [ ] Multiple employees reporting to same manager

---

## API Endpoints Summary

### New Endpoints
- `GET /employees/:id/reports` - Get direct reports
- `GET /employees/:id/manager` - Get manager info

### Modified Endpoints
- `POST /employees` - Accept manager_id
- `PUT /employees/:id` - Accept manager_id
- `POST /leave/requests` - Auto-set approver_id
- `POST /expenses` - Auto-set approver_id

---

## UI/UX Considerations

1. **Manager Selection**:
   - Searchable dropdown
   - Show employee name, department, designation
   - Clear indication if no manager selected
   - Prevent selecting self as manager

2. **Approval Display**:
   - Clear indication of who needs to approve
   - Show manager name in request cards
   - Different styling for "Awaiting Your Approval" vs "Awaiting Manager Approval"

3. **Manager Dashboard**:
   - Prominent pending approvals count
   - Quick action buttons (Approve/Reject)
   - Filter by request type (Leave/Expense)
   - Sort by date, priority

---

## Estimated Implementation Time

- **Phase 1 (Backend)**: 4-6 hours
- **Phase 2 (Frontend Forms)**: 3-4 hours
- **Phase 3 (Approval Workflow)**: 4-5 hours
- **Phase 4 (Notifications)**: 2-3 hours
- **Phase 5 (Advanced)**: 6-8 hours (optional)

**Total Core Implementation**: ~13-18 hours
**With Advanced Features**: ~19-26 hours

---

## Notes

1. The `manager_id` field already exists in the database, so no migration needed for basic structure
2. Consider adding a `manager_name` computed field or join in queries for better performance
3. For large organizations, consider caching manager relationships
4. Consider adding audit logs for manager assignment changes
5. Think about handling manager changes mid-request (should pending requests follow old or new manager?)

---

## Questions to Consider

1. What happens if a manager is deleted or deactivated?
   - Option A: Reassign all their reports to their manager
   - Option B: Set manager_id to null (admin approval)
   - Option C: Prevent deletion if they have reports

2. Should there be a maximum depth for reporting hierarchy?
   - Prevent: Manager → Manager → Manager (too deep)

3. Can an employee have multiple managers?
   - Current schema supports only one manager
   - Consider matrix organizations if needed

4. What about temporary managers during leave?
   - Consider delegation feature

5. Should managers see all requests or only pending ones?
   - Recommendation: Show pending + recently approved/rejected

---

## Next Steps

1. Review and approve this plan
2. Start with Step 1 (Backend auto-routing)
3. Test thoroughly before moving to frontend
4. Implement incrementally, testing each phase
5. Gather user feedback and iterate
