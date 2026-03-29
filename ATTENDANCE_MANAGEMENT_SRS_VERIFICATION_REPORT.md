# Attendance Management (Shift-based) SRS Verification Report

**SRS Section:** 5.1, 5.2 - Attendance Management (Shift-based)  
**Verification Date:** 2024  
**Audit Approach:** Strict verification against SRS requirements

---

## Executive Summary

**Overall Compliance: 50%**

- ✅ **Fully Compliant:** 2/8 requirements (25%)
- ⚠️ **Partially Compliant:** 4/8 requirements (50%)
- ❌ **Not Compliant:** 2/8 requirements (25%)

**Critical Gaps:**
1. ❌ `shift_id` not stored in attendance records (field exists but not populated)
2. ❌ Late minutes and early leave minutes not stored (only calculated)
3. ❌ Absent status not automatically determined
4. ❌ Holiday/Weekly Off status not automatically determined
5. ⚠️ Overnight shift date handling unclear (uses clock-in date, not shift date)
6. ❌ Missing checkout not handled
7. ❌ Multiple punches edge case (prevented but not documented)

---

## 5.1 Attendance Capture

### ✅ Users Mark Attendance (Check-in / Check-out)
**SRS Requirement:** Users mark attendance (check-in / check-out)

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `POST /api/attendance/clock-in` - Clock in endpoint
- `POST /api/attendance/clock-out` - Clock out endpoint
- Validates employee belongs to user
- Prevents duplicate clock-in/clock-out
- Records location (latitude, longitude)

**Code References:**
- `server/routes/attendance.ts:63-246` - Clock in
- `server/routes/attendance.ts:248-448` - Clock out

---

### ✅ System Records: Employee, Date, Time(s)
**SRS Requirement:** System records: Employee, Date, Time(s)

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `attendance` table has: `employee_id`, `date`, `clock_in`, `clock_out`
- All fields populated on clock-in/clock-out
- Uses `TIMESTAMP WITH TIME ZONE` for times

**Code Evidence:**
```sql
-- attendance table (001_initial_schema.sql:60-75)
CREATE TABLE IF NOT EXISTS attendance (
  id UUID PRIMARY KEY,
  employee_id UUID REFERENCES employees(id),
  date DATE NOT NULL,
  clock_in TIMESTAMP WITH TIME ZONE,
  clock_out TIMESTAMP WITH TIME ZONE,
  ...
);
```

**Code References:**
- `server/routes/attendance.ts:208-214` - Insert attendance on clock-in
- `server/routes/attendance.ts:409-417` - Update attendance on clock-out

---

### ❌ Related Shift (from Roster)
**SRS Requirement:** Related shift (from roster)

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ✅ `shift_id` field exists in `attendance` table schema
- ❌ **CRITICAL:** `shift_id` is NOT populated when clocking in/out
- ⚠️ Shift is queried for late/early detection but not stored

**Code Evidence:**
```sql
-- attendance table has shift_id field
CREATE TABLE IF NOT EXISTS attendance (
  ...
  shift_id UUID REFERENCES shifts(id),  -- Field exists
  ...
);
```

```typescript
// server/routes/attendance.ts:208-214
// INSERT does NOT include shift_id
INSERT INTO attendance (employee_id, date, clock_in, location_latitude, location_longitude, status)
VALUES ($1, $2, $3, $4, $5, $6)
-- ❌ shift_id is missing!
```

**Gap:**
- SRS requires: "Related shift (from roster)"
- Current: Shift is queried but not stored in attendance record
- Impact: Cannot directly query attendance by shift, cannot track shift-specific attendance patterns

**Fix Required:**
```typescript
// In clock-in endpoint, after finding shift:
const shiftId = shiftResult.rows.length > 0 ? shiftResult.rows[0].id : null;

// Include shift_id in INSERT:
INSERT INTO attendance (employee_id, date, clock_in, shift_id, location_latitude, location_longitude, status)
VALUES ($1, $2, $3, $4, $5, $6, $7)
```

---

### ⚠️ Night Shifts Crossing Midnight
**SRS Requirement:** Night shifts crossing midnight: stored with shift date OR split logically but linked to same shift

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ Overnight shifts handled in shift assignment (end_time set to next day)
- ⚠️ **ISSUE:** Attendance `date` field uses clock-in date, not shift date
- ⚠️ **ISSUE:** For night shift starting 22:00, if employee clocks in at 23:00, date is today, but shift_date might be different
- ❌ No explicit logic to handle midnight crossing in attendance

**Code Evidence:**
```typescript
// server/routes/attendance.ts:101-102
const now = new Date();
const date = now.toISOString().split("T")[0];  // Uses clock-in date

// For night shift 22:00-06:00:
// - Shift assigned with shift_date = 2024-01-01, end_time = 2024-01-02 06:00
// - Employee clocks in at 2024-01-01 23:00
// - Attendance date = 2024-01-01 ✅ (matches shift_date)
// - Employee clocks out at 2024-01-02 06:00
// - Attendance date = 2024-01-01 ✅ (same date, correct)
```

**Gap:**
- Current: Uses clock-in date (which works for most cases)
- SRS allows: "stored with shift date OR split logically"
- Issue: If employee clocks in after midnight for a night shift, date might not match shift_date
- Need: Explicit logic to determine attendance date based on shift date for overnight shifts

**Edge Case Not Handled:**
- Night shift: 22:00 (Jan 1) - 06:00 (Jan 2)
- Employee clocks in at 00:30 (Jan 2)
- Current: attendance.date = 2024-01-02
- Shift: shift_date = 2024-01-01
- **Mismatch:** Attendance date doesn't match shift date

**Fix Required:**
```typescript
// Determine attendance date based on shift date for overnight shifts
let attendanceDate = now.toISOString().split("T")[0];
if (shiftResult.rows.length > 0) {
  const shift = shiftResult.rows[0];
  const shiftDate = shift.shift_date; // Use shift date for overnight shifts
  // If shift crosses midnight and current time is before shift end, use shift date
  if (shift.end_time > shift.start_time + 24 hours) {
    // Overnight shift
    attendanceDate = shiftDate;
  }
}
```

---

## 5.2 Shift-based Attendance Evaluation

### ⚠️ Links Attendance Record with Assigned Shift
**SRS Requirement:** System automatically links attendance record with assigned shift

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ Shift is queried during clock-in/clock-out
- ✅ Shift information used for late/early detection
- ❌ **CRITICAL:** `shift_id` not stored in attendance record
- ⚠️ Link is implicit (via employee_id + date), not explicit (via shift_id)

**Gap:**
- SRS requires: "Links attendance record with assigned shift"
- Current: Shift queried but not stored
- Impact: Cannot directly query "all attendance for shift X"

**Fix Required:**
- Store `shift_id` in attendance record (see 5.1.3)

---

### ✅ Calculates Total Working Hours
**SRS Requirement:** Calculates: total working hours

**Status:** ✅ **FULLY IMPLEMENTED**

**Evidence:**
- `hours_worked DECIMAL(5,2)` field in attendance table
- Calculated on clock-out: `(clock_out - clock_in) / (1000 * 60 * 60)`
- Rounded to 2 decimals
- Validated (0-24 hours)

**Code References:**
- `server/routes/attendance.ts:360-373` - Hours calculation
- `server/routes/attendance.ts:409-417` - Stored in attendance record

---

### ❌ Calculates Late Minutes
**SRS Requirement:** Calculates: late minutes

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ✅ Late detection exists (compares clock-in to shift start + grace period)
- ✅ Status set to "late" if late
- ❌ **MISSING:** Late minutes not stored/calculated
- ⚠️ Minutes late calculated but not stored: `const minutesLate = (now.getTime() - shiftStart.getTime()) / (1000 * 60);`

**Code Evidence:**
```typescript
// server/routes/attendance.ts:191-196
const minutesLate = (now.getTime() - shiftStart.getTime()) / (1000 * 60);
// ✅ Calculated but ❌ NOT STORED

if (minutesLate > gracePeriod) {
  status = "late";
  isLate = true;
  // ❌ minutesLate value is lost
}
```

**Gap:**
- SRS requires: "Calculates: late minutes"
- Current: Late detected but minutes not stored
- Need: Store `late_minutes` in attendance table

**Fix Required:**
```sql
ALTER TABLE attendance ADD COLUMN late_minutes INTEGER;
```

```typescript
// Store late minutes
if (minutesLate > gracePeriod) {
  status = "late";
  isLate = true;
  lateMinutes = Math.round(minutesLate); // Store this
}
```

---

### ❌ Calculates Early Leave Minutes
**SRS Requirement:** Calculates: early leave minutes

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ✅ Early leave detection exists (compares clock-out to shift end - margin)
- ✅ Status set to "early-leave" if early
- ❌ **MISSING:** Early leave minutes not stored/calculated
- ⚠️ Early leave detected but minutes not calculated/stored

**Code Evidence:**
```typescript
// server/routes/attendance.ts:375-393
// Early leave detected but minutes not calculated
if (now < earlyThreshold) {
  isEarlyLeave = true;
  // ❌ Minutes early not calculated/stored
}
```

**Gap:**
- SRS requires: "Calculates: early leave minutes"
- Current: Early leave detected but minutes not stored
- Need: Calculate and store `early_leave_minutes`

**Fix Required:**
```sql
ALTER TABLE attendance ADD COLUMN early_leave_minutes INTEGER;
```

```typescript
// Calculate and store early leave minutes
if (now < earlyThreshold) {
  isEarlyLeave = true;
  const minutesEarly = Math.round((shiftEnd.getTime() - now.getTime()) / (1000 * 60));
  earlyLeaveMinutes = minutesEarly; // Store this
}
```

---

### ⚠️ Determines Status: Present
**SRS Requirement:** Determines status per day: Present

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ Status set to "present" on clock-in (default)
- ✅ Status remains "present" if not late/early
- ⚠️ **ISSUE:** Status only set if employee clocks in (no automatic "present" for employees who don't clock in)

**Code References:**
- `server/routes/attendance.ts:176` - Default status = "present"
- `server/routes/attendance.ts:208-214` - Status stored on clock-in

---

### ❌ Determines Status: Absent
**SRS Requirement:** Determines status per day: Absent (no attendance and no leave)

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ❌ No automatic determination of "absent" status
- ❌ No batch job/cron to mark absent employees
- ❌ Absent status only set manually by admin
- ⚠️ If employee doesn't clock in, no attendance record is created (not marked as absent)

**Gap:**
- SRS requires: "Absent (no attendance and no leave)"
- Current: No automatic absent determination
- Need: Daily job to check:
  - Employee has shift assigned for date
  - No attendance record exists
  - No approved leave exists
  - → Mark as "absent"

**Fix Required:**
```typescript
// Daily cron job or endpoint to mark absent employees
// For each employee with shift on date:
// 1. Check if attendance record exists
// 2. Check if approved leave exists
// 3. If neither, create attendance record with status = 'absent'
```

---

### ⚠️ Determines Status: Leave
**SRS Requirement:** Determines status per day: Leave (if approved leave exists)

**Status:** ⚠️ **PARTIALLY IMPLEMENTED**

**Current Implementation:**
- ✅ Leave checked during clock-in/clock-out (blocks if on leave)
- ⚠️ **ISSUE:** Status not automatically set to "leave" for employees on approved leave
- ⚠️ If employee doesn't clock in, status is not set to "leave" automatically
- ❌ No automatic "leave" status assignment

**Code Evidence:**
```typescript
// server/routes/attendance.ts:118-133
// Leave checked but status not set
const leaveCheck = await client.query(...);
if (leaveCheck.rows.length > 0 && !leaveCheck.rows[0].is_partial) {
  return res.status(400).json({ error: "Cannot clock in" });
  // ❌ Status not set to "leave"
}
```

**Gap:**
- SRS requires: "Leave (if approved leave exists)"
- Current: Leave blocks clock-in but doesn't set status automatically
- Need: When leave is approved, automatically create attendance record with status = "leave"

**Fix Required:**
```typescript
// In leave approval endpoint, after approving leave:
// Create attendance records for leave period with status = 'leave'
for (let date = start_date; date <= end_date; date++) {
  await client.query(
    `INSERT INTO attendance (employee_id, date, status)
     VALUES ($1, $2, 'leave')
     ON CONFLICT (employee_id, date) DO UPDATE SET status = 'leave'`,
    [employee_id, date]
  );
}
```

---

### ❌ Determines Status: Holiday / Weekly Off
**SRS Requirement:** Determines status per day: Holiday / Weekly Off

**Status:** ❌ **NOT IMPLEMENTED**

**Current Implementation:**
- ✅ Holidays table exists (`holidays`)
- ✅ Weekend configuration exists in settings (`weekend_days`)
- ❌ **MISSING:** No automatic "holiday" or "weekly-off" status
- ❌ No status values for "holiday" or "weekly-off" in attendance enum
- ❌ No logic to mark attendance as holiday/weekly off

**Code Evidence:**
```sql
-- attendance status enum (001_initial_schema.sql:69)
CHECK (status IN ('present', 'absent', 'late', 'leave', 'half-day'))
-- ❌ 'holiday' and 'weekly-off' not in enum
```

**Gap:**
- SRS requires: "Holiday / Weekly Off"
- Current: No holiday/weekly off status
- Need:
  1. Add "holiday" and "weekly-off" to status enum
  2. Daily job to check holidays/weekends and mark attendance

**Fix Required:**
```sql
-- Add holiday and weekly-off status
ALTER TABLE attendance DROP CONSTRAINT attendance_status_check;
ALTER TABLE attendance 
ADD CONSTRAINT attendance_status_check 
CHECK (status IN ('present', 'absent', 'late', 'leave', 'half-day', 'holiday', 'weekly-off'));
```

```typescript
// Daily job to mark holidays/weekly off
// For each employee:
// 1. Check if date is holiday → status = 'holiday'
// 2. Check if date is weekend (and not working) → status = 'weekly-off'
```

---

## Edge Cases Not Handled

### ❌ Missing Checkout
**Issue:** Employee clocks in but never clocks out

**Current Behavior:**
- Attendance record created with `clock_in` but `clock_out = NULL`
- `hours_worked = NULL`
- No automatic handling

**SRS Requirement:** Not explicitly stated, but should be handled

**Fix Required:**
- Daily job to detect missing checkouts
- Auto-clock-out at shift end time (if configured)
- Or mark as "incomplete" status
- Or send notification to employee/manager

---

### ⚠️ Multiple Punches
**Issue:** Employee tries to clock in multiple times

**Current Behavior:**
- ✅ Prevented: "Already clocked in today" error
- ⚠️ **ISSUE:** No support for multiple shifts per day
- ⚠️ **ISSUE:** No support for break punches (lunch break)

**SRS Requirement:** Not explicitly stated

**Edge Cases:**
- Employee works two shifts in one day
- Employee takes lunch break (needs to clock out/in)
- Employee forgets to clock out, clocks in next day

**Fix Required:**
- Support multiple attendance records per day (remove UNIQUE constraint)
- Or support break punches in punch_records
- Or allow "break" status

---

### ⚠️ Timezone Handling
**Issue:** Employees in different timezones

**Current Behavior:**
- Uses `TIMESTAMP WITH TIME ZONE` (good)
- Server timezone used for date calculation
- No employee timezone preference

**SRS Requirement:** Not explicitly stated

**Edge Cases:**
- Employee travels to different timezone
- Employee works remotely from different timezone
- Shift times in different timezone

**Fix Required:**
- Store employee timezone preference
- Convert times to employee timezone for display
- Use employee timezone for date calculation

---

### ❌ Overnight Shift Date Mismatch
**Issue:** Night shift crossing midnight - attendance date vs shift date

**Current Behavior:**
- Uses clock-in date for attendance.date
- For night shift 22:00-06:00:
  - Shift: shift_date = 2024-01-01
  - Clock-in at 23:00 → attendance.date = 2024-01-01 ✅
  - Clock-in at 00:30 → attendance.date = 2024-01-02 ❌ (mismatch with shift_date)

**SRS Requirement:** "stored with shift date OR split logically but linked to same shift"

**Fix Required:**
- Use shift_date for attendance.date when shift crosses midnight
- Or split attendance into two records (one for each day) but link to same shift

---

## Missing Features Summary

### P0 - Production Blocking

1. **❌ Store shift_id in Attendance**
   - Field exists but not populated
   - Impact: Cannot link attendance to shift directly

2. **❌ Store Late Minutes and Early Leave Minutes**
   - Calculated but not stored
   - Impact: Cannot report on late/early statistics

3. **❌ Automatic Absent Status**
   - No automatic determination
   - Impact: Absent employees not tracked automatically

4. **❌ Automatic Leave Status**
   - Leave blocks clock-in but doesn't set status
   - Impact: Leave days not marked in attendance automatically

### P1 - High Priority

5. **❌ Holiday/Weekly Off Status**
   - No status values or logic
   - Impact: Holidays/weekends not tracked in attendance

6. **⚠️ Overnight Shift Date Handling**
   - Uses clock-in date, may mismatch shift date
   - Impact: Incorrect date for night shift attendance

### P2 - Medium Priority

7. **❌ Missing Checkout Handling**
   - No automatic detection/handling
   - Impact: Incomplete attendance records

8. **⚠️ Multiple Punches Support**
   - Prevented but no support for breaks/multiple shifts
   - Impact: Cannot handle complex work patterns

---

## Compliance Score

| Category | Score | Status |
|----------|-------|--------|
| Attendance Capture | 60% | ⚠️ Partial |
| Shift-based Evaluation | 40% | ❌ Poor |
| **Overall** | **50%** | ⚠️ **Partial** |

---

## Recommendations

### Immediate Fixes (P0)

1. **Store shift_id in Attendance**
   ```typescript
   // In clock-in, after finding shift:
   const shiftId = shiftResult.rows.length > 0 ? shiftResult.rows[0].id : null;
   // Include in INSERT
   ```

2. **Add late_minutes and early_leave_minutes Fields**
   ```sql
   ALTER TABLE attendance 
   ADD COLUMN late_minutes INTEGER,
   ADD COLUMN early_leave_minutes INTEGER;
   ```

3. **Automatic Absent Status**
   - Create daily cron job
   - Check employees with shifts but no attendance/leave
   - Mark as "absent"

4. **Automatic Leave Status**
   - In leave approval, create attendance records with status = "leave"

### Short-Term Fixes (P1)

5. **Add Holiday/Weekly Off Status**
   - Update status enum
   - Create daily job to mark holidays/weekends

6. **Fix Overnight Shift Date**
   - Use shift_date for attendance.date when shift crosses midnight

### Long-Term Fixes (P2)

7. **Missing Checkout Handling**
   - Auto-clock-out at shift end
   - Or notification system

8. **Multiple Punches Support**
   - Remove UNIQUE constraint or support breaks

---

## Conclusion

The Attendance Management (Shift-based) implementation has **significant gaps**:

1. **shift_id not stored** - Core requirement missing
2. **Late/early minutes not stored** - Calculated but lost
3. **Absent/Leave/Holiday/Weekly Off not automatic** - Manual only
4. **Overnight shift date handling** - May mismatch

**Production Readiness: 50%** - Not ready without P0 fixes.

**Estimated Fix Time:**
- P0 fixes: 2-3 days
- P1 fixes: 1-2 days
- P2 fixes: 1-2 days
- **Total: 4-7 days**

---

**Report Generated:** 2024  
**Next Review:** After P0 fixes implementation
