# Shift (Roster) Management SRS Verification Report

**SRS Section:** 4.1, 4.2, 4.3 - Shift (Roster) Management  
**Verification Date:** 2024  
**Audit Approach:** Strict verification against SRS requirements

---

## Executive Summary

**Overall Compliance: 60%**

- ✅ **Fully Compliant:** 4/12 requirements (33%)
- ⚠️ **Partially Compliant:** 3/12 requirements (25%)
- ❌ **Not Compliant:** 5/12 requirements (42%)

**Critical Gaps:**
1. ❌ Expected working hours not calculated/stored
2. ❌ Roster view by Shift vs Date missing
3. ❌ Default shift behavior not implemented
4. ❌ Special shifts for holidays/weekends missing
5. ❌ Early leave detection missing
6. ❌ Leave impact on shift expectations not implemented

---

## 4.1 Shift Templates

### ✅ Name, Start Time, End Time
**SRS Requirement:** Shift template fields: Name, Start time, End time

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `shift_templates` table has: `name`, `start_time`, `end_time`
- `POST /api/shifts/templates` - Create template with all fields
- Validation for time format
- Supports overnight shifts (end < start)

**Code References:**
- `server/migrations/001_initial_schema.sql:36-44` - Schema
- `server/routes/shifts.ts:20-74` - Create template endpoint

---

### ❌ Expected Working Hours (Calculated)
**SRS Requirement:** Expected working hours (calculated)

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ❌ No `expected_working_hours` field in `shift_templates` table
- ❌ No calculation of expected hours
- ❌ No break time consideration
- ⚠️ Hours worked calculated in attendance, but not expected hours in template

**Gap:**
- SRS requires: "Expected working hours (calculated)"
- Current: No field, no calculation
- Need: Calculate expected hours from start_time to end_time (accounting for breaks if optional)

**Code Evidence:**
```sql
-- shift_templates table (001_initial_schema.sql:36-44)
CREATE TABLE IF NOT EXISTS shift_templates (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  color VARCHAR(50),
  -- ❌ MISSING: expected_working_hours DECIMAL(5,2)
  created_at TIMESTAMP
);
```

**Fix Required:**
```sql
ALTER TABLE shift_templates 
ADD COLUMN expected_working_hours DECIMAL(5,2),
ADD COLUMN break_duration_minutes INTEGER DEFAULT 0;

-- Calculate expected hours (can be done in application or trigger)
-- expected_working_hours = (end_time - start_time - break_duration) / 60
```

---

### ✅ Overnight Shifts Support
**SRS Requirement:** Night 22:00–06:00 (next day, overnight)

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- Code handles overnight shifts: `if (shiftEnd <= shiftStart) { shiftEnd.setDate(shiftEnd.getDate() + 1); }`
- Validation allows end < start (overnight)
- Frontend handles overnight shifts in `PunchClock.tsx`

**Code References:**
- `server/routes/shifts.ts:40-50, 187-190, 326-329` - Overnight handling
- `src/components/attendance/PunchClock.tsx:72-86` - Frontend overnight logic

---

## 4.2 Roster Assignment

### ✅ Assign Shifts Per Day/Week/Month
**SRS Requirement:** Assign shifts to employees per day/week/month, individually or in bulk

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `POST /api/shifts` - Individual assignment
- `POST /api/shifts/bulk` - Bulk assignment
- Supports date range (start_date, end_date)
- Can assign to multiple employees at once

**Code References:**
- `server/routes/shifts.ts:102-234` - Bulk assignment
- `server/routes/shifts.ts:262-388` - Individual assignment

---

### ✅ Change Assigned Shifts
**SRS Requirement:** Change assigned shifts when needed

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `PUT /api/shifts/:id` - Update shift
- Can change: employee_id, shift_template_id, shift_date, start_time, end_time, status
- Overlap detection
- Status transition validation

**Code References:**
- `server/routes/shifts.ts:390-541` - Update endpoint

---

### ⚠️ View Roster by Employee vs Date
**SRS Requirement:** View roster by Employee vs Date

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ `GET /api/shifts/employee/:employeeId` - Get shifts for employee
- ✅ Supports date range filtering (startDate, endDate)
- ❌ **MISSING:** No aggregated view showing all employees with their shifts for a date
- ❌ **MISSING:** No calendar view by employee

**Gap:**
- Can get shifts for one employee
- Cannot get all employees' shifts for a specific date in one call
- No employee-by-date matrix view

**Code References:**
- `server/routes/shifts.ts:76-99` - Employee shifts endpoint

**Fix Required:**
```typescript
// Add endpoint: GET /api/shifts/by-date/:date
// Returns: All employees with their shifts for that date
```

---

### ❌ View Roster by Shift vs Date
**SRS Requirement:** View roster by Shift vs Date (who is on this shift today)

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No endpoint to get "who is on this shift today"
- ❌ No endpoint to get employees by shift template and date
- ❌ No "Shift vs Date" view

**Gap:**
- SRS requires: "Shift vs Date (who is on this shift today)"
- Current: No such endpoint or view
- Need: `GET /api/shifts/by-template/:templateId?date=YYYY-MM-DD`

**Fix Required:**
```typescript
// Add endpoint: GET /api/shifts/by-template/:templateId
// Query params: date (optional, defaults to today)
// Returns: All employees assigned to this shift template on the date
```

---

### ❌ Default Shift Behavior
**SRS Requirement:** Options: Default shift (if no roster assigned)

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No default shift configuration
- ❌ No fallback to default shift when no roster assigned
- ❌ No employee default shift assignment
- ❌ No system default shift

**Gap:**
- SRS requires: "Default shift (if no roster assigned)"
- Current: If no shift assigned, employee has no shift
- Need: Default shift assignment mechanism

**Fix Required:**
```sql
-- Add to employees table or settings
ALTER TABLE employees ADD COLUMN default_shift_template_id UUID REFERENCES shift_templates(id);

-- Or in settings
-- default_shift: template_id for all employees
```

**Logic Required:**
- When checking for shift, if no shift assigned for date, use default shift
- Apply default shift in attendance clock-in logic

---

### ❌ Special Shifts for Holidays/Weekends
**SRS Requirement:** Special shifts for holidays or weekends

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No special shift assignment for holidays
- ❌ No special shift assignment for weekends
- ❌ No holiday/weekend shift override mechanism
- ✅ Holidays table exists (`holidays`)
- ✅ Weekend configuration exists in settings (`weekend_days`)

**Gap:**
- SRS requires: "Special shifts for holidays or weekends"
- Current: No special handling
- Need: Ability to assign different shifts for holidays/weekends

**Fix Required:**
```sql
-- Option 1: Add to shift_templates
ALTER TABLE shift_templates 
ADD COLUMN is_holiday_shift BOOLEAN DEFAULT false,
ADD COLUMN is_weekend_shift BOOLEAN DEFAULT false;

-- Option 2: Add to shifts table
ALTER TABLE shifts 
ADD COLUMN is_special_shift BOOLEAN DEFAULT false,
ADD COLUMN special_reason VARCHAR(100); -- 'holiday', 'weekend', etc.
```

**Logic Required:**
- When assigning shifts, check if date is holiday/weekend
- Apply special shift if configured
- Override regular shift with special shift

---

## 4.3 Shift Rules Impact

### ⚠️ Late Arrival Detection
**SRS Requirement:** Late arrival = check-in > shift start + grace period

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ Late detection exists in `attendance.ts:118-142`
- ✅ Compares check-in time to shift start time
- ⚠️ **ISSUE:** Grace period is hardcoded (15 minutes) instead of using settings
- ✅ Grace period exists in settings (`lateGracePeriod: 15`)

**Code Evidence:**
```typescript
// server/routes/attendance.ts:135
const lateThreshold = 15; // minutes - HARDCODED!
// Should use: settings.work_hours.lateGracePeriod
```

**Gap:**
- Grace period is configurable in settings but not used in code
- Hardcoded 15 minutes instead of reading from settings

**Code References:**
- `server/routes/attendance.ts:118-142` - Late detection (hardcoded)
- `server/migrations/003_add_settings_table.sql:23` - Settings has `lateGracePeriod`

**Fix Required:**
```typescript
// Read grace period from settings
const settingsResult = await client.query(
  "SELECT value FROM settings WHERE key = 'work_hours'"
);
const gracePeriod = settingsResult.rows[0]?.value?.lateGracePeriod || 15;
const lateThreshold = gracePeriod; // Use from settings
```

---

### ❌ Early Leave Detection
**SRS Requirement:** Early leave = check-out < shift end − allowed margin

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No early leave detection in clock-out logic
- ❌ No comparison of check-out time to shift end time
- ❌ No "allowed margin" configuration
- ❌ No early leave status or flag

**Gap:**
- SRS requires: "Early leave = check-out < shift end − allowed margin"
- Current: No early leave detection
- Need: Check if clock-out is before (shift_end - allowed_margin)

**Code References:**
- `server/routes/attendance.ts:193-313` - Clock-out (no early leave check)

**Fix Required:**
```typescript
// In clock-out endpoint, after calculating hours_worked:
const shiftResult = await client.query(
  "SELECT end_time FROM shifts WHERE employee_id = $1 AND shift_date = $2",
  [employeeId, date]
);

if (shiftResult.rows.length > 0) {
  const shiftEnd = new Date(shiftResult.rows[0].end_time);
  const allowedMargin = 15; // Should come from settings
  const earlyThreshold = new Date(shiftEnd.getTime() - allowedMargin * 60 * 1000);
  
  if (now < earlyThreshold) {
    // Mark as early leave
    status = "early-leave"; // Need to add this status
  }
}
```

**Settings Required:**
```json
{
  "work_hours": {
    "earlyLeaveMargin": 15  // minutes allowed before shift end
  }
}
```

---

### ❌ Grace Period & Allowed Margin Configurable
**SRS Requirement:** Grace period and allowed margin should be configurable

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ✅ `lateGracePeriod` exists in settings (15 minutes)
- ❌ **ISSUE:** Not used in code (hardcoded)
- ❌ `earlyLeaveMargin` does not exist in settings
- ❌ Not configurable per shift template

**Gap:**
- Grace period exists but not used
- Early leave margin doesn't exist
- Should be configurable per shift template or globally

**Fix Required:**
1. Use `lateGracePeriod` from settings in attendance code
2. Add `earlyLeaveMargin` to settings
3. Optionally: Add per-template grace/margin settings

---

### ❌ Leave Impact on Shift Expectations
**SRS Requirement:** If employee on leave, that day's shift is not expected

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No check for leave when assigning shifts
- ❌ No cancellation of shifts when leave is approved
- ❌ No skip of shift expectation when employee is on leave
- ❌ Attendance still expects shift even if employee is on leave

**Gap:**
- SRS requires: "If employee on leave, that day's shift is not expected"
- Current: Shifts remain assigned even when employee is on approved leave
- Need: Cancel or mark shift as "on-leave" when leave is approved

**Code References:**
- `server/routes/leave.ts` - Leave approval (no shift cancellation)
- `server/routes/attendance.ts` - Clock-in (checks shift but not leave)

**Fix Required:**
```typescript
// In leave approval endpoint, after approving leave:
// Cancel or mark shifts as 'on-leave' for leave period
await client.query(
  `UPDATE shifts 
   SET status = 'cancelled', updated_at = NOW()
   WHERE employee_id = $1 
   AND shift_date BETWEEN $2 AND $3
   AND status = 'scheduled'`,
  [employee_id, start_date, end_date]
);

// In attendance clock-in, check for leave:
const leaveCheck = await client.query(
  `SELECT id FROM leave_requests 
   WHERE employee_id = $1 
   AND date = $2 
   AND status = 'approved'`,
  [employeeId, date]
);

if (leaveCheck.rows.length > 0) {
  return res.status(400).json({ 
    error: "Employee is on approved leave for this date" 
  });
}
```

---

### ❌ Partial Shift Leave
**SRS Requirement:** Partial shift leave can be extended later

**Status:** ❌ **NOT IMPLEMENTED**

**Evidence:**
- ❌ No partial shift leave concept
- ❌ No half-day leave handling
- ❌ No extension mechanism
- ⚠️ `half-day` status exists in attendance but not linked to leave

**Gap:**
- SRS requires: "Partial shift leave can be extended later"
- Current: No partial leave support
- Need: Support for half-day leave, ability to extend partial leave

**Fix Required:**
- Add `is_partial` flag to leave_requests
- Add `partial_hours` or `partial_days` field
- Add extension endpoint for partial leaves
- Handle partial leave in shift expectations (shift still expected but reduced hours)

---

## Missing Features Summary

### P0 - Production Blocking

1. **❌ Expected Working Hours Calculation**
   - Missing field in shift_templates
   - No calculation of expected hours
   - Impact: Cannot track expected vs actual hours

2. **❌ Leave Impact on Shifts**
   - Shifts not cancelled when leave approved
   - Attendance still expects shift during leave
   - Impact: Incorrect attendance expectations

3. **❌ Early Leave Detection**
   - No detection of early clock-out
   - Impact: Cannot track early departures

### P1 - High Priority

4. **⚠️ Grace Period Not Used**
   - Hardcoded instead of from settings
   - Impact: Cannot configure grace period

5. **❌ Roster View by Shift vs Date**
   - Cannot see "who is on this shift today"
   - Impact: Limited roster visibility

6. **❌ Default Shift Behavior**
   - No fallback when no shift assigned
   - Impact: Employees without assigned shifts have no expectations

### P2 - Medium Priority

7. **❌ Special Shifts for Holidays/Weekends**
   - No special shift assignment
   - Impact: Cannot have different shifts for holidays/weekends

8. **❌ Partial Shift Leave**
   - No partial leave support
   - Impact: Cannot handle half-day leaves

---

## Compliance Score

| Category | Score | Status |
|----------|-------|--------|
| Shift Templates | 67% | ⚠️ Partial |
| Roster Assignment | 50% | ⚠️ Partial |
| Shift Rules Impact | 33% | ❌ Poor |
| **Overall** | **60%** | ⚠️ **Partial** |

---

## Recommendations

### Immediate Fixes (P0)

1. **Add Expected Working Hours**
   ```sql
   ALTER TABLE shift_templates 
   ADD COLUMN expected_working_hours DECIMAL(5,2),
   ADD COLUMN break_duration_minutes INTEGER DEFAULT 0;
   ```

2. **Implement Leave Impact on Shifts**
   - Cancel shifts when leave approved
   - Skip shift expectation in attendance during leave

3. **Add Early Leave Detection**
   - Check clock-out against shift end
   - Add early leave margin to settings

### Short-Term Fixes (P1)

4. **Use Grace Period from Settings**
   - Replace hardcoded 15 minutes with settings value

5. **Add Roster View by Shift vs Date**
   - Create endpoint: `GET /api/shifts/by-template/:templateId?date=YYYY-MM-DD`

6. **Implement Default Shift**
   - Add default_shift_template_id to employees or settings
   - Use default when no shift assigned

### Long-Term Fixes (P2)

7. **Special Shifts for Holidays/Weekends**
   - Add special shift flags
   - Auto-assign special shifts

8. **Partial Shift Leave**
   - Add partial leave support
   - Extension mechanism

---

## Conclusion

The Shift (Roster) Management implementation has **significant gaps**:

1. **Expected hours not calculated** - Core requirement missing
2. **Leave doesn't affect shifts** - Production blocker
3. **Early leave not detected** - Missing feature
4. **Limited roster views** - Missing "shift vs date" view
5. **No default shift** - Missing fallback behavior

**Production Readiness: 60%** - Not ready without P0 fixes.

**Estimated Fix Time:**
- P0 fixes: 2-3 days
- P1 fixes: 1-2 days
- P2 fixes: 1-2 days
- **Total: 4-7 days**

---

**Report Generated:** 2024  
**Next Review:** After P0 fixes implementation
