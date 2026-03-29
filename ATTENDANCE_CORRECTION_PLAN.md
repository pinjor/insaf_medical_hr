# 📋 Attendance Correction Request System - Implementation Plan

## Overview
Allow employees to request attendance corrections (e.g., for being late) and have managers/admins approve these requests. Approved requests will update the attendance record and show an "Adjusted" indicator.

---

## 🗄️ Database Schema

### 1. Create `attendance_correction_requests` Table

```sql
CREATE TABLE IF NOT EXISTS attendance_correction_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  attendance_id UUID REFERENCES attendance(id) ON DELETE CASCADE,
  request_date DATE NOT NULL,
  current_status VARCHAR(50) NOT NULL, -- e.g., "late", "absent", "present"
  requested_status VARCHAR(50) NOT NULL, -- e.g., "present", "on-time"
  reason TEXT NOT NULL,
  supporting_notes TEXT,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by UUID REFERENCES employees(id),
  reviewed_at TIMESTAMP WITH TIME ZONE,
  review_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_attendance_correction_employee ON attendance_correction_requests(employee_id);
CREATE INDEX idx_attendance_correction_status ON attendance_correction_requests(status);
CREATE INDEX idx_attendance_correction_date ON attendance_correction_requests(request_date);
```

### 2. Update `attendance` Table

Add column to track if record was adjusted:
```sql
ALTER TABLE attendance 
ADD COLUMN IF NOT EXISTS is_adjusted BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS adjusted_by UUID REFERENCES employees(id),
ADD COLUMN IF NOT EXISTS adjusted_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS correction_request_id UUID REFERENCES attendance_correction_requests(id);
```

---

## 🔧 Backend Implementation

### 1. Create Migration File
**File:** `server/migrations/XXX_attendance_correction_requests.sql`
- Create the table schema
- Add indexes for performance
- Update attendance table

### 2. Create Service Layer
**File:** `server/services/attendanceCorrection.ts`
- `createRequest()` - Create new correction request
- `getRequestsByEmployee()` - Get employee's own requests
- `getPendingRequestsForManager()` - Get pending requests for manager's subordinates
- `approveRequest()` - Approve and update attendance
- `rejectRequest()` - Reject request with notes
- `cancelRequest()` - Allow employee to cancel pending request

### 3. Create API Routes
**File:** `server/routes/attendanceCorrections.ts`

**Endpoints:**
- `POST /api/attendance-corrections` - Create new request (Employee)
- `GET /api/attendance-corrections/my-requests` - Get employee's requests
- `GET /api/attendance-corrections/pending` - Get pending requests (Manager/Admin)
- `PUT /api/attendance-corrections/:id/approve` - Approve request (Manager/Admin)
- `PUT /api/attendance-corrections/:id/reject` - Reject request (Manager/Admin)
- `PUT /api/attendance-corrections/:id/cancel` - Cancel request (Employee)

**Authorization:**
- Employees can create/view their own requests
- Managers can view/approve requests from their subordinates
- Admins can view/approve all requests

### 4. Update Attendance Routes
**File:** `server/routes/attendance.ts`
- When fetching attendance, include `is_adjusted` flag
- When approving correction, update the attendance record:
  - Update status
  - Update clock_in/clock_out if needed
  - Set `is_adjusted = true`
  - Set `adjusted_by` and `adjusted_at`

---

## 🎨 Frontend Implementation

### 1. Create Service
**File:** `src/services/attendanceCorrections.ts`
```typescript
export interface AttendanceCorrectionRequest {
  id: string;
  employee_id: string;
  attendance_id?: string;
  request_date: string;
  current_status: string;
  requested_status: string;
  reason: string;
  supporting_notes?: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  reviewed_by?: string;
  reviewed_at?: string;
  review_notes?: string;
  created_at: string;
  updated_at: string;
  // Joined data
  employee_name?: string;
  attendance?: Attendance;
}
```

### 2. Create Hooks
**File:** `src/hooks/useAttendanceCorrections.ts`
- `useMyCorrectionRequests()` - Get employee's requests
- `usePendingCorrectionRequests()` - Get pending requests (Manager/Admin)
- `useCreateCorrectionRequest()` - Mutation to create request
- `useApproveCorrectionRequest()` - Mutation to approve
- `useRejectCorrectionRequest()` - Mutation to reject
- `useCancelCorrectionRequest()` - Mutation to cancel

### 3. Update Attendance Page
**File:** `src/pages/Attendance.tsx`

**Add New Tab:**
- "Request Correction" tab (only for employees, not managers/admins)
- Show form to submit correction request
- Show list of employee's own requests with status

**Add Manager/Admin Section:**
- "Pending Requests" tab or section
- Show list of pending requests from subordinates
- Allow approve/reject actions

### 4. Create Components

**File:** `src/components/attendance/CorrectionRequestForm.tsx`
- Form fields:
  - Date picker (select date to correct)
  - Current status (read-only, from attendance record)
  - Requested status (dropdown: present, on-time, etc.)
  - Reason (required textarea)
  - Supporting notes (optional)
- Validation
- Submit handler

**File:** `src/components/attendance/CorrectionRequestList.tsx`
- Display employee's own requests
- Show status badges
- Allow cancel for pending requests

**File:** `src/components/attendance/PendingCorrectionsPanel.tsx`
- Display pending requests for managers
- Show employee name, date, reason
- Approve/Reject buttons
- Review notes input

### 5. Update My Attendance Display
**File:** `src/pages/Attendance.tsx` (My Attendance tab)
- Add "Adjusted" badge/indicator for records where `is_adjusted = true`
- Show tooltip with adjustment details (who approved, when)

---

## 📊 User Flow

### Employee Flow:
1. Employee goes to Attendance page → "Request Correction" tab
2. Selects date from calendar (shows existing attendance record)
3. Sees current status (e.g., "Late")
4. Selects requested status (e.g., "Present")
5. Fills reason and notes
6. Submits request
7. Request appears in "My Requests" with "Pending" status
8. After approval, attendance record updates
9. "My Attendance" tab shows "Adjusted" badge on corrected record

### Manager/Admin Flow:
1. Manager/Admin goes to Attendance page
2. Sees "Pending Requests" section/tab
3. Views list of pending requests from subordinates
4. Clicks on request to see details
5. Approves or rejects with review notes
6. If approved:
   - Attendance record is updated
   - Request status changes to "approved"
   - Employee sees updated attendance with "Adjusted" badge

---

## 🔐 Permissions & Validation

### Permissions:
- **Employee**: Can create/view own requests, cancel own pending requests
- **Manager**: Can view/approve requests from direct subordinates
- **Admin**: Can view/approve all requests

### Validation:
- Cannot request correction for future dates
- Cannot request correction for dates older than X days (e.g., 30 days)
- Cannot have multiple pending requests for the same date
- Cannot change status to same as current status
- Manager can only approve requests from their subordinates

---

## 🎯 Implementation Order

### Phase 1: Backend Foundation
1. ✅ Create database migration
2. ✅ Create service layer
3. ✅ Create API routes
4. ✅ Test endpoints with Postman/Thunder Client

### Phase 2: Frontend - Employee Side
5. ✅ Create service and hooks
6. ✅ Create correction request form component
7. ✅ Add "Request Correction" tab to Attendance page
8. ✅ Create request list component

### Phase 3: Frontend - Manager/Admin Side
9. ✅ Create pending requests panel
10. ✅ Add approval/rejection UI
11. ✅ Integrate into Attendance page

### Phase 4: Integration & Polish
12. ✅ Update attendance display with "Adjusted" badge
13. ✅ Add notifications for request status changes
14. ✅ Add email/notification when request is approved/rejected
15. ✅ Testing and bug fixes

---

## 📝 Additional Features (Future Enhancements)

1. **Bulk Correction Requests** - Allow multiple dates in one request
2. **Attachment Support** - Upload supporting documents (medical certificates, etc.)
3. **Auto-Approval Rules** - Auto-approve certain types of requests
4. **Correction History** - View all past corrections
5. **Analytics** - Track correction request patterns
6. **Reminders** - Notify managers of pending requests

---

## 🧪 Testing Checklist

- [ ] Employee can create correction request
- [ ] Employee can view own requests
- [ ] Employee can cancel pending request
- [ ] Manager can see pending requests from subordinates
- [ ] Manager can approve request
- [ ] Manager can reject request with notes
- [ ] Admin can see all pending requests
- [ ] Approved request updates attendance record
- [ ] Adjusted attendance shows "Adjusted" badge
- [ ] Cannot create duplicate pending requests
- [ ] Validation works correctly
- [ ] Permissions are enforced

---

## 📦 Files to Create/Modify

### New Files:
1. `server/migrations/XXX_attendance_correction_requests.sql`
2. `server/services/attendanceCorrection.ts`
3. `server/routes/attendanceCorrections.ts`
4. `src/services/attendanceCorrections.ts`
5. `src/hooks/useAttendanceCorrections.ts`
6. `src/components/attendance/CorrectionRequestForm.tsx`
7. `src/components/attendance/CorrectionRequestList.tsx`
8. `src/components/attendance/PendingCorrectionsPanel.tsx`

### Modified Files:
1. `server/routes/attendance.ts` - Include is_adjusted in responses
2. `src/pages/Attendance.tsx` - Add new tabs and integrate components
3. `src/services/attendance.ts` - Update Attendance interface to include is_adjusted

---

This plan provides a complete roadmap for implementing the attendance correction request system. Start with Phase 1 (Backend) and work through each phase systematically.
