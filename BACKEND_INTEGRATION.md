# Backend Integration Documentation

This document describes the complete backend service implementation and how all components are connected to the PostgreSQL database via Express.js REST API.

## Architecture Overview

```
Frontend Components
    ↓
React Hooks (useEmployees, useAttendance, etc.)
    ↓
Service Layer (employees.ts, attendance.ts, etc.)
    ↓
API Client (api-client.ts)
    ↓
Express.js REST API
    ↓
PostgreSQL Database (via pg library)
```

## Service Layer

All database operations are handled through service functions located in `src/services/`:

### 1. Employee Service (`src/services/employees.ts`)
- `getAll()` - Fetch all employees
- `getById(id)` - Get employee by ID
- `getByUserId(userId)` - Get employee by auth user ID
- `create(employee)` - Create new employee
- `update(id, updates)` - Update employee
- `delete(id)` - Delete employee
- `search(query)` - Search employees

### 2. Attendance Service (`src/services/attendance.ts`)
- `getByDate(date)` - Get attendance for a specific date
- `getByEmployee(employeeId, startDate?, endDate?)` - Get employee attendance history
- `clockIn(employeeId, latitude?, longitude?)` - Record clock in
- `clockOut(employeeId, latitude?, longitude?)` - Record clock out
- `getPunchRecords(employeeId, date?)` - Get punch records

### 3. Shift Service (`src/services/shifts.ts`)
- `getTemplates()` - Get all shift templates
- `getShifts(startDate, endDate)` - Get shifts for date range
- `getByEmployee(employeeId, startDate?, endDate?)` - Get employee shifts
- `create(shift)` - Create shift
- `update(id, updates)` - Update shift
- `delete(id)` - Delete shift

### 4. Leave Service (`src/services/leave.ts`)
- `getLeaveTypes()` - Get all leave types
- `getBalance(employeeId, year?)` - Get leave balance
- `getRequests(employeeId?, status?)` - Get leave requests
- `createRequest(request)` - Create leave request
- `updateRequestStatus(id, status, approverId, rejectionReason?)` - Update request status

### 5. Expense Service (`src/services/expenses.ts`)
- `getCategories()` - Get expense categories
- `getExpenses(employeeId?, status?)` - Get expenses
- `create(expense)` - Create expense claim
- `updateStatus(id, status, approverId, rejectionReason?)` - Update expense status

## React Hooks

Custom hooks in `src/hooks/` provide React Query integration:

### Employee Hooks
- `useEmployees()` - Fetch all employees
- `useEmployee(id)` - Fetch single employee
- `useCreateEmployee()` - Create employee mutation
- `useUpdateEmployee()` - Update employee mutation
- `useDeleteEmployee()` - Delete employee mutation
- `useCurrentEmployee()` - Get current user's employee record

### Attendance Hooks
- `useAttendance(date)` - Get attendance for date
- `useEmployeeAttendance(employeeId, startDate?, endDate?)` - Get employee attendance
- `usePunchRecords(employeeId, date?)` - Get punch records
- `useClockIn()` - Clock in mutation
- `useClockOut()` - Clock out mutation

### Other Hooks
- `useShiftTemplates()` - Get shift templates
- `useShifts(startDate, endDate)` - Get shifts
- `useLeaveTypes()` - Get leave types
- `useLeaveBalance(employeeId, year?)` - Get leave balance
- `useLeaveRequests(employeeId?, status?)` - Get leave requests
- `useExpenseCategories()` - Get expense categories
- `useExpenses(employeeId?, status?)` - Get expenses

## Component Integration

### Employees Page
- Uses `useEmployees()` to fetch all employees
- Uses `useDeleteEmployee()` for deactivation
- Real-time data from database
- Search and filter functionality

### Attendance Page
- Uses `useAttendance(date)` to fetch daily attendance
- Uses `useEmployees()` to get employee details
- Displays real attendance records from database
- Date picker updates data automatically

### Punch Clock Component
- Uses `useCurrentEmployee()` to get current user's employee record
- Uses `useClockIn()` and `useClockOut()` mutations
- Uses `usePunchRecords()` to display today's records
- Saves GPS location with punch records
- Real-time updates after punch in/out

### Leave Page
- Uses `useLeaveTypes()` to get leave types
- Uses `useLeaveBalance()` to get current user's balance
- Uses `useLeaveRequests()` to get all requests
- Uses `useUpdateLeaveRequestStatus()` for approvals/rejections
- Real-time data from database

### Expenses Page
- Uses `useExpenseCategories()` to get categories
- Uses `useExpenses()` to get all expenses
- Calculates budget utilization from real data
- Displays expense claims from database

## Data Flow

### Example: Clock In Flow

1. User clicks "Punch In" button
2. `PunchClock` component calls `handlePunch()`
3. `useClockIn()` hook is triggered
4. Service function `attendanceService.clockIn()` is called
5. Supabase client inserts into `punch_records` table
6. Supabase client upserts `attendance` table
7. React Query invalidates cache
8. UI updates automatically with new data

### Example: View Employees Flow

1. `Employees` page component mounts
2. `useEmployees()` hook fetches data
3. Service function `employeeService.getAll()` is called
4. Supabase client queries `employees` table
5. Data is cached by React Query
6. Component renders with real data
7. Updates automatically when data changes

## Database Schema

All tables are defined in `supabase/migrations/001_initial_schema.sql`:

- **employees** - Employee profiles
- **shift_templates** - Shift definitions
- **shifts** - Employee shift assignments
- **attendance** - Daily attendance records
- **punch_records** - Clock in/out records
- **leave_types** - Leave type definitions
- **leave_balances** - Employee leave balances
- **leave_requests** - Leave applications
- **expense_categories** - Expense categories
- **expenses** - Expense claims

## Security

- All API routes require JWT authentication
- Passwords are hashed with bcryptjs (10 rounds)
- SQL injection protection via parameterized queries
- CORS enabled for frontend communication
- JWT tokens expire after 7 days
- Tokens stored in localStorage
- Policies defined in migration file
- Authentication required for all operations

## Error Handling

- All service functions throw errors
- React Query handles error states
- Toast notifications for user feedback
- Error messages displayed in UI

## Testing the Integration

1. **Test Authentication**
   - Sign up a new user
   - Verify user is created in Supabase auth
   - Create employee record linked to user

2. **Test Punch Clock**
   - Clock in with GPS location
   - Verify record in `punch_records` table
   - Verify attendance record created
   - Clock out and verify hours calculated

3. **Test Employees**
   - View employees list
   - Verify data from database
   - Test search and filter

4. **Test Attendance**
   - View attendance for today
   - Change date and verify data updates
   - Verify employee details are loaded

5. **Test Leave**
   - View leave balance
   - Create leave request
   - Approve/reject request
   - Verify status updates

6. **Test Expenses**
   - View expense categories
   - View expense claims
   - Verify budget calculations

## Troubleshooting

### Data Not Loading
- Check Supabase connection (environment variables)
- Verify database schema is migrated
- Check browser console for errors
- Verify RLS policies allow access

### Mutations Not Working
- Check user is authenticated
- Verify employee record exists
- Check RLS policies for insert/update
- Verify required fields are provided

### Real-time Updates Not Working
- Check React Query cache invalidation
- Verify mutations invalidate correct queries
- Check network tab for API calls

## Next Steps

1. Add more service functions as needed
2. Implement optimistic updates
3. Add pagination for large datasets
4. Implement real-time subscriptions
5. Add data validation
6. Implement caching strategies
