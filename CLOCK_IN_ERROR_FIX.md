# Clock-In Error Fix (400 Bad Request)

## Issue
Getting `400 Bad Request` error when trying to clock in via the Punch Clock component.

## Fixes Applied

### 1. Improved Error Handling
Updated `src/hooks/useAttendance.ts` to properly extract and display backend error messages:

```typescript
onError: (error: any) => {
  console.error("Clock in error:", error);
  const errorMessage = error.error || error.message || "Failed to clock in";
  toast.error(errorMessage);
}
```

The backend returns errors in the format `{ error: "message" }`, so we now check both `error.error` and `error.message`.

### 2. Added Employee Status Validation
Updated `src/components/attendance/PunchClock.tsx` to check if employee is active before allowing clock in:

```typescript
if (currentEmployee.status !== "active") {
  toast.error("Cannot clock in/out. Your employee account is not active. Please contact administrator.");
  return;
}
```

## Common Causes of 400 Error

The backend returns 400 Bad Request for the following reasons:

### 1. Already Clocked In
**Error Message:** "Already clocked in today. Please clock out first."

**Solution:** 
- Check if you're already clocked in
- Clock out first, then clock in again
- Or wait until the next day

### 2. Employee Not Found
**Error Message:** "Employee not found"

**Solution:**
- Ensure your user account has an associated employee record
- Contact administrator to create your employee profile

### 3. Inactive Employee
**Error Message:** "Cannot clock in for inactive employee"

**Solution:**
- Your employee account status must be "active"
- Contact administrator to activate your account

### 4. Employee on Leave
**Error Message:** "Employee is on approved leave for this date. Cannot clock in."

**Solution:**
- You cannot clock in on days you have approved leave
- If this is a mistake, contact your manager or administrator

### 5. Missing Employee ID
**Error Message:** "employeeId is required"

**Solution:**
- This should not happen with the current fix
- If it does, ensure your employee record is properly linked to your user account

## How to Debug

1. **Check Browser Console:**
   - Open browser DevTools (F12)
   - Go to Console tab
   - Look for error messages starting with "Clock in error:"
   - The error object will show the actual backend response

2. **Check Network Tab:**
   - Open browser DevTools (F12)
   - Go to Network tab
   - Find the `POST /api/attendance/clock-in` request
   - Check the Response tab to see the exact error message from backend

3. **Check Employee Record:**
   - Ensure you have an employee record linked to your user account
   - Verify your employee status is "active"
   - Check if you're already clocked in for today

## Testing

After the fix, when you try to clock in:

1. ✅ You should see the actual error message from the backend (not just "Failed to clock in")
2. ✅ The error will be logged to console for debugging
3. ✅ Employee status is checked before making the API call

## Backend Validation

The backend (`server/routes/attendance.ts`) validates:

1. ✅ `employeeId` is provided
2. ✅ Employee exists in database
3. ✅ Employee belongs to authenticated user (for employees)
4. ✅ Employee status is "active"
5. ✅ Not already clocked in today
6. ✅ Not on approved leave (for full-day leaves)

## Next Steps

If you still get a 400 error:

1. Check the browser console for the detailed error message
2. Check the Network tab to see the backend response
3. Verify your employee record exists and is active
4. Check if you're already clocked in for today
5. Contact administrator if the issue persists

---

**Last Updated:** 2024-12-19
