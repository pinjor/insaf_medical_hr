# Database Seed Data

This document describes the sample data that gets populated when you run the seed script.

## Running the Seed Script

```bash
npm run seed
```

This will populate your database with sample data for testing and development.

## Sample Data Included

### Users (5 users)
- **Admin User**: admin@workforce.com
- **John Doe**: john.doe@workforce.com
- **Jane Smith**: jane.smith@workforce.com
- **Bob Johnson**: bob.johnson@workforce.com
- **Alice Williams**: alice.williams@workforce.com

**Password for all users**: `password123`

### Employees (4 employees)
1. **John Doe** (EMP-001)
   - Department: Engineering
   - Designation: Senior Developer
   - Location: New York
   - Status: Active

2. **Jane Smith** (EMP-002)
   - Department: Marketing
   - Designation: Marketing Manager
   - Location: Los Angeles
   - Status: Active

3. **Bob Johnson** (EMP-003)
   - Department: Sales
   - Designation: Sales Executive
   - Location: Chicago
   - Status: Active

4. **Alice Williams** (EMP-004)
   - Department: HR
   - Designation: HR Manager
   - Location: Houston
   - Status: Active

### Shifts
- **30 days** of shifts created (starting from today)
- Each employee has shifts assigned
- Mix of different shift templates (Morning, Day, Evening, Night)

### Attendance Records
- **Last 7 days** of attendance records
- Clock in/out times with GPS coordinates
- Hours worked calculated automatically
- Punch records for each clock in/out

### Leave Data
- **Leave balances** for all employees and leave types
- **3 leave requests**:
  - 1 pending (John Doe - Annual Leave)
  - 1 approved (Jane Smith - Sick Leave)
  - 1 pending (Bob Johnson - Annual Leave)

### Expenses
- **4 expense claims**:
  - Client Meeting Travel - $450.00 (Approved)
  - New Laptop - $1,200.00 (Pending)
  - Conference Registration - $800.00 (Approved)
  - HR Certification Course - $600.00 (Pending)

## Default Data (Already in Database)

The migration script also creates:

### Shift Templates (4)
- Morning Shift: 06:00 - 14:00
- Day Shift: 09:00 - 17:00
- Evening Shift: 14:00 - 22:00
- Night Shift: 22:00 - 06:00

### Leave Types (4)
- Annual Leave: 20 days (carry forward: 5 days)
- Sick Leave: 10 days
- Personal Leave: 5 days
- Unpaid Leave: 15 days

### Expense Categories (4)
- Travel: $20,000 budget
- Equipment: $15,000 budget
- Training: $10,000 budget
- Miscellaneous: $5,000 budget

## Testing the Application

After seeding:

1. **Login** with any of the sample users:
   - Email: `john.doe@workforce.com`
   - Password: `password123`

2. **View Dashboard**:
   - You'll see attendance charts
   - Recent activity
   - Upcoming shifts
   - Leave overview

3. **Test Features**:
   - View employees list
   - Check attendance records
   - View shifts calendar
   - Manage leave requests
   - Review expenses

## Resetting Data

To clear and reseed the database:

```bash
npm run seed
```

**Note**: The seed script will truncate existing data before inserting new data. Make sure you don't have important production data before running it.

## Customizing Seed Data

Edit `server/db/seed.ts` to:
- Add more employees
- Change dates and times
- Modify leave requests
- Add more expenses
- Adjust shift assignments

## Important Notes

- All dates are relative to "today" (when you run the seed)
- GPS coordinates are randomly generated around New York area
- Hours worked are calculated based on clock in/out times
- Leave balances are randomly assigned (within limits)
- Manager relationships are set (John Doe is manager of others)
