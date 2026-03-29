# Quick Test: Leave Attendance Not Showing

## Step 1: Check Backend Logs

When you open the Attendance page, check your **backend console** (where `npm run dev:server` is running). You should see:

```
[Attendance] Date: 2026-02-01, Role: admin, Manager ID: null
[Attendance] Found X employees on approved leave
```

**If you see "Found 0"**, the backend query isn't finding leave records.

## Step 2: Check Frontend Console

Open browser DevTools (F12) → Console tab. You should see:

```
[Attendance Frontend] Received data: { ... }
```

This shows what data the frontend received from the backend.

## Step 3: Verify Leave Request Exists

Run this SQL query in your database:

```sql
-- Check if leave request exists and is approved
SELECT 
  lr.id,
  e.full_name as employee_name,
  lr.start_date,
  lr.end_date,
  lr.status,
  lr.is_partial,
  e.manager_id
FROM leave_requests lr
JOIN employees e ON e.id = lr.employee_id
WHERE CURRENT_DATE BETWEEN lr.start_date AND lr.end_date
  AND lr.status = 'approved'
ORDER BY lr.start_date;
```

**Expected**: Should return at least 1 row if there's an approved leave for today.

## Step 4: Test Backend API Directly

Open browser and go to:
```
http://localhost:3001/api/attendance/date/2026-02-01
```

(Replace `2026-02-01` with today's date in YYYY-MM-DD format)

**Check the response** - it should include records with `"status": "leave"` if there are employees on leave.

## Step 5: Common Issues

### Issue A: Backend Not Restarted
**Solution**: Restart the backend server
```bash
# Stop server (Ctrl+C)
npm run dev:server
```

### Issue B: Leave Request Not Approved
**Solution**: Check leave request status in database
```sql
UPDATE leave_requests 
SET status = 'approved' 
WHERE id = '<leave_request_id>';
```

### Issue C: Date Not in Range
**Solution**: Verify today's date is between start_date and end_date
```sql
SELECT 
  CURRENT_DATE as today,
  start_date,
  end_date,
  CURRENT_DATE BETWEEN start_date AND end_date as in_range
FROM leave_requests
WHERE id = '<leave_request_id>';
```

### Issue D: Existing Attendance Record
**Solution**: If employee has an attendance record, leave won't show. Check:
```sql
SELECT * FROM attendance 
WHERE employee_id = '<employee_id>' 
AND date = CURRENT_DATE;
```

If this returns a row, delete it to see the leave:
```sql
DELETE FROM attendance 
WHERE employee_id = '<employee_id>' 
AND date = CURRENT_DATE;
```

### Issue E: Manager Not Seeing Subordinates
**Solution**: Verify manager_id is set correctly
```sql
SELECT 
  e.id,
  e.full_name,
  e.manager_id,
  m.full_name as manager_name
FROM employees e
LEFT JOIN employees m ON m.id = e.manager_id
WHERE e.id = '<subordinate_employee_id>';
```

## Step 6: Manual Test

1. **Create a test leave request**:
   ```sql
   INSERT INTO leave_requests (
     employee_id, 
     leave_type_id, 
     start_date, 
     end_date, 
     days, 
     status
   )
   SELECT 
     e.id,
     (SELECT id FROM leave_types LIMIT 1),
     CURRENT_DATE,
     CURRENT_DATE,
     1,
     'approved'
   FROM employees e
   WHERE e.id = '<your_subordinate_employee_id>'
   LIMIT 1;
   ```

2. **Restart backend server**

3. **Refresh attendance page**

4. **Check console logs** - should show the leave record

## What to Share for Debugging

If still not working, share:

1. **Backend console output** when accessing attendance page
2. **Frontend console output** (F12 → Console)
3. **API response** from `http://localhost:3001/api/attendance/date/YYYY-MM-DD`
4. **SQL query results** from Step 3 above

---

**Last Updated**: 2024-12-19
