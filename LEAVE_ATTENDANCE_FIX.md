# Fix: Leave Status Not Showing in Attendance

## Issue
Employees on approved leave are not showing up in the attendance cards and table.

## Fix Applied

### Backend Changes (`server/routes/attendance.ts`)

1. **Added Leave Query**: The endpoint now queries `leave_requests` table to find employees on approved leave
2. **Virtual Attendance Records**: Creates virtual attendance records with status "leave" for employees on approved full-day leave
3. **Role-Based Filtering**: 
   - **Admins**: See all employees on leave
   - **Managers**: See only their subordinates on leave
   - **Employees**: See their own leave status

### Key Changes

```typescript
// Query for employees on approved leave
let leaveQuery = `SELECT DISTINCT lr.employee_id, lr.id as leave_request_id, lr.start_date, lr.end_date
   FROM leave_requests lr
   WHERE $1::date BETWEEN lr.start_date AND lr.end_date
   AND lr.status = 'approved'
   AND (lr.is_partial = false OR lr.is_partial IS NULL)
   AND NOT EXISTS (
     SELECT 1 FROM attendance a 
     WHERE a.employee_id = lr.employee_id 
     AND a.date = $1::date
   )`;
```

## Troubleshooting

### Step 1: Restart Backend Server
**IMPORTANT**: The backend server must be restarted for changes to take effect.

```bash
# Stop the current server (Ctrl+C)
# Then restart:
npm run dev:server
```

### Step 2: Check Backend Logs
When you access the attendance page, check the backend console for:
```
[Attendance] Date: 2026-02-01, Role: admin, Manager ID: null
[Attendance] Found X employees on approved leave
[Attendance] Leave records: [...]
```

### Step 3: Verify Leave Request Data

Check if the leave request exists and is approved:

```sql
-- Run this query in your database
SELECT 
  lr.id,
  lr.employee_id,
  e.full_name,
  lr.start_date,
  lr.end_date,
  lr.status,
  lr.is_partial
FROM leave_requests lr
JOIN employees e ON e.id = lr.employee_id
WHERE '2026-02-01' BETWEEN lr.start_date AND lr.end_date
  AND lr.status = 'approved';
```

### Step 4: Verify Date Format
Make sure the date being sent matches the format in the database:
- Frontend sends: `2026-02-01` (YYYY-MM-DD)
- Database stores: `2026-02-01` (DATE type)

### Step 5: Check for Existing Attendance Records
The query excludes employees who already have an attendance record for that date. If an employee has both an attendance record AND is on leave, only the attendance record will show.

To check:
```sql
SELECT * FROM attendance 
WHERE date = '2026-02-01' 
AND employee_id = '<subordinate_employee_id>';
```

## Common Issues

### Issue 1: Leave Request Not Approved
**Symptom**: Leave exists but doesn't show in attendance
**Solution**: Ensure the leave request status is 'approved'

### Issue 2: Partial Leave
**Symptom**: Employee on partial leave doesn't show
**Solution**: Currently only full-day leaves (`is_partial = false`) are shown. Partial leaves are handled differently.

### Issue 3: Date Range
**Symptom**: Leave doesn't show for specific date
**Solution**: Verify the date falls between `start_date` and `end_date` of the leave request

### Issue 4: Manager Not Seeing Subordinates
**Symptom**: Manager can't see subordinate's leave
**Solution**: 
1. Verify the subordinate has `manager_id` set to the manager's employee ID
2. Check backend logs to see if `managerEmployeeId` is being found

### Issue 5: Admin Not Seeing All Leaves
**Symptom**: Admin should see all but doesn't
**Solution**: 
1. Verify user role is 'admin'
2. Check backend logs for role detection
3. Ensure `managerEmployeeId` is null for admins

## Testing

### Test Case 1: Admin View
1. Login as admin
2. Go to Attendance → All Attendance tab
3. Select today's date
4. Verify "On Leave" card shows correct count
5. Click "On Leave" card
6. Verify table shows employees on leave

### Test Case 2: Manager View
1. Login as manager
2. Ensure you have subordinates
3. Create an approved leave for a subordinate for today
4. Go to Attendance → All Attendance tab
5. Select today's date
6. Verify "On Leave" card shows the subordinate
7. Click "On Leave" card
8. Verify only subordinates on leave are shown

### Test Case 3: Employee View
1. Login as employee
2. Create an approved leave for today
3. Go to Attendance → My Attendance tab
4. Verify your leave shows in the table

## API Endpoint

The endpoint `/api/attendance/date/:date` now returns:
- Regular attendance records (from `attendance` table)
- Virtual leave records (for employees on approved leave without attendance records)

Virtual leave records have:
- `id`: `leave-{leave_request_id}`
- `status`: `'leave'`
- `notes`: `'On approved leave'`
- `clock_in`: `null`
- `clock_out`: `null`

## Next Steps

If still not working:
1. Check backend console logs for the debug messages
2. Verify the leave request exists and is approved in the database
3. Check the date format matches (YYYY-MM-DD)
4. Ensure backend server was restarted
5. Check browser Network tab to see the API response

---

**Last Updated**: 2024-12-19
