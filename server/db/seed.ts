import { pool } from "./connection.js";
import bcrypt from "bcryptjs";

async function seed() {
  try {
    console.log("🌱 Seeding database with sample data...");

    // Always clear existing data to ensure fresh seed with Bangladeshi names
    console.log("  Clearing existing data...");
    try {
      // Disable foreign key checks temporarily
      await pool.query("SET session_replication_role = 'replica'");
      await pool.query("TRUNCATE TABLE expenses, leave_requests, leave_balances, attendance, punch_records, shifts, employees, users CASCADE");
      await pool.query("SET session_replication_role = 'origin'");
      console.log("  ✓ Cleared all existing data");
    } catch (error: any) {
      // If truncate fails, try deleting in order
      console.log("  Attempting alternative cleanup method...");
      await pool.query("DELETE FROM expenses");
      await pool.query("DELETE FROM leave_requests");
      await pool.query("DELETE FROM leave_balances");
      await pool.query("DELETE FROM attendance");
      await pool.query("DELETE FROM punch_records");
      await pool.query("DELETE FROM shifts");
      await pool.query("DELETE FROM employees");
      await pool.query("DELETE FROM users");
      console.log("  ✓ Cleared all existing data");
    }

    // Create sample users with Bangladeshi names
    console.log("  Creating users...");
    const passwordHash = await bcrypt.hash("password123", 10);
    
    const usersResult = await pool.query(
      `INSERT INTO users (email, password_hash, full_name, role) VALUES
        ('admin@workforce.com', $1, 'Abdur Rahman', 'admin'),
        ('yasir.arafat@workforce.com', $1, 'Yasir Arafat', 'employee'),
        ('sujon.khan@workforce.com', $1, 'Sujon Khan', 'employee'),
        ('fatima.akter@workforce.com', $1, 'Fatima Akter', 'employee'),
        ('karim.uddin@workforce.com', $1, 'Karim Uddin', 'employee'),
        ('nusrat.jahan@workforce.com', $1, 'Nusrat Jahan', 'employee'),
        ('shahid.khan@workforce.com', $1, 'Shahid Khan', 'employee'),
        ('tasnim.begum@workforce.com', $1, 'Tasnim Begum', 'employee')
      RETURNING id, email, full_name`,
      [passwordHash]
    );

    const users = usersResult.rows;
    console.log(`  ✓ Created ${users.length} users`);

    // Create sample employees with Bangladeshi names and locations
    console.log("  Creating employees...");
    const employeesResult = await pool.query(
      `INSERT INTO employees (
        user_id, employee_id, full_name, email, phone, department, designation,
        location, address, emergency_contact, join_date, status, avatar
      ) VALUES
        ($1, 'EMP-000', 'Abdur Rahman', 'admin@workforce.com', '+880-1712-345678', 'Administration', 'System Administrator', 'Dhaka', 'Dhanmondi, Dhaka-1205', '+880-1712-345679', '2023-01-01', 'active', 'AR'),
        ($2, 'EMP-001', 'Yasir Arafat', 'yasir.arafat@workforce.com', '+880-1712-345680', 'Technology', 'Senior Developer', 'Dhaka', 'Gulshan, Dhaka-1212', '+880-1712-345681', '2023-01-15', 'active', 'YA'),
        ($3, 'EMP-002', 'Sujon Khan', 'sujon.khan@workforce.com', '+880-1712-345682', 'Marketing', 'Marketing Manager', 'Chittagong', 'Agrabad, Chittagong-4100', '+880-1712-345683', '2023-02-20', 'active', 'SK'),
        ($4, 'EMP-003', 'Fatima Akter', 'fatima.akter@workforce.com', '+880-1712-345684', 'Sales', 'Sales Executive', 'Sylhet', 'Zindabazar, Sylhet-3100', '+880-1712-345685', '2023-03-10', 'active', 'FA'),
        ($5, 'EMP-004', 'Karim Uddin', 'karim.uddin@workforce.com', '+880-1712-345686', 'Human Resources', 'HR Manager', 'Rajshahi', 'Shah Makhdum, Rajshahi-6100', '+880-1712-345687', '2023-04-05', 'active', 'KU'),
        ($6, 'EMP-005', 'Nusrat Jahan', 'nusrat.jahan@workforce.com', '+880-1712-345688', 'Technology', 'Junior Developer', 'Dhaka', 'Banani, Dhaka-1213', '+880-1712-345689', '2023-05-10', 'active', 'NJ'),
        ($7, 'EMP-006', 'Shahid Khan', 'shahid.khan@workforce.com', '+880-1712-345690', 'Finance', 'Accountant', 'Khulna', 'Khan Jahan Ali, Khulna-9100', '+880-1712-345691', '2023-06-15', 'active', 'SK'),
        ($8, 'EMP-007', 'Tasnim Begum', 'tasnim.begum@workforce.com', '+880-1712-345692', 'Technology', 'Software Engineer', 'Dhaka', 'Mirpur, Dhaka-1216', '+880-1712-345693', '2023-07-20', 'active', 'TB')
      RETURNING id, employee_id, full_name, department`,
      [users[0].id, users[1].id, users[2].id, users[3].id, users[4].id, users[5].id, users[6].id, users[7].id]
    );

    const employees = employeesResult.rows;
    console.log(`  ✓ Created ${employees.length} employees`);

    // Set manager relationships (admin is manager of all others)
    await pool.query(
      `UPDATE employees SET manager_id = $1 WHERE id IN ($2, $3, $4, $5, $6, $7, $8)`,
      [employees[0].id, employees[1].id, employees[2].id, employees[3].id, employees[4].id, employees[5].id, employees[6].id, employees[7].id]
    );
    console.log("  ✓ Set manager relationships");

    // Create leave balances
    console.log("  Creating leave balances...");
    const leaveTypesResult = await pool.query("SELECT id, name FROM leave_types");
    const leaveTypes = leaveTypesResult.rows;
    const currentYear = new Date().getFullYear();

    for (const employee of employees) {
      for (const leaveType of leaveTypes) {
        let totalDays = 20; // Default
        if (leaveType.name === 'Annual Leave') {
          totalDays = 20;
        } else if (leaveType.name === 'Sick Leave') {
          totalDays = 10;
        } else if (leaveType.name === 'Casual Leave') {
          totalDays = 5;
        } else if (leaveType.name === 'Personal Leave') {
          totalDays = 5;
        }
        
        // Create realistic demo data - some used, some remaining
        const usedDays = Math.floor(Math.random() * Math.min(5, totalDays * 0.4)); // Use up to 40% but max 5 days
        const remainingDays = totalDays - usedDays;
        
        await pool.query(
          `INSERT INTO leave_balances (employee_id, leave_type_id, total_days, used_days, remaining_days, year)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [employee.id, leaveType.id, totalDays, usedDays, remainingDays, currentYear]
        );
      }
    }
    console.log(`  ✓ Created leave balances for ${employees.length} employees for year ${currentYear}`);

    // Create sample shifts for the next 30 days
    console.log("  Creating shifts...");
    const shiftTemplatesResult = await pool.query("SELECT id, name, start_time, end_time FROM shift_templates");
    const shiftTemplates = shiftTemplatesResult.rows;

    const today = new Date();
    let shiftCount = 0;

    for (let i = 0; i < 30; i++) {
      const shiftDate = new Date(today);
      shiftDate.setDate(today.getDate() + i);

      for (const employee of employees) {
        const template = shiftTemplates[Math.floor(Math.random() * shiftTemplates.length)];
        const startTime = new Date(shiftDate);
        const [hours, minutes] = template.start_time.split(':');
        startTime.setHours(parseInt(hours), parseInt(minutes), 0);

        const endTime = new Date(startTime);
        const [endHours, endMinutes] = template.end_time.split(':');
        endTime.setHours(parseInt(endHours), parseInt(endMinutes), 0);

        // Adjust for night shift
        if (template.name === 'Night Shift') {
          endTime.setDate(endTime.getDate() + 1);
        }

        await pool.query(
          `INSERT INTO shifts (employee_id, shift_template_id, shift_date, start_time, end_time, status)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [employee.id, template.id, shiftDate.toISOString().split('T')[0], startTime, endTime, 'scheduled']
        );
        shiftCount++;
      }
    }
    console.log(`  ✓ Created ${shiftCount} shifts`);

    // Create attendance records for the last 7 days
    console.log("  Creating attendance records...");
    for (let i = 6; i >= 0; i--) {
      const date = new Date(today);
      date.setDate(today.getDate() - i);
      const dateStr = date.toISOString().split('T')[0];

      // Skip admin user for attendance (admins typically don't clock in/out)
      const employeesForAttendance = employees.filter(emp => emp.employee_id !== 'EMP-000');
      for (const employee of employeesForAttendance) {
        // Skip weekends randomly
        if (date.getDay() === 0 || date.getDay() === 6) {
          if (Math.random() > 0.3) continue; // 70% chance of skipping weekends
        }

        const clockIn = new Date(date);
        clockIn.setHours(9 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0);

        const clockOut = new Date(clockIn);
        clockOut.setHours(17 + Math.floor(Math.random() * 2), Math.floor(Math.random() * 60), 0);

        const hoursWorked = (clockOut.getTime() - clockIn.getTime()) / (1000 * 60 * 60);

        await pool.query(
          `INSERT INTO attendance (employee_id, date, clock_in, clock_out, hours_worked, status)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (employee_id, date) DO NOTHING`,
          [employee.id, dateStr, clockIn, clockOut, hoursWorked.toFixed(2), 'present']
        );

        // Create punch records
        await pool.query(
          `INSERT INTO punch_records (employee_id, punch_type, punch_time, location_latitude, location_longitude)
           VALUES ($1, 'in', $2, $3, $4), ($1, 'out', $5, $3, $4)`,
          [
            employee.id,
            clockIn,
            23.8103 + (Math.random() - 0.5) * 0.01, // Dhaka area with variation
            90.4125 + (Math.random() - 0.5) * 0.01,
            clockOut
          ]
        );
      }
    }
    console.log(`  ✓ Created attendance records for last 7 days`);

    // Create leave requests
    console.log("  Creating leave requests...");
    const leaveRequests = [
      {
        employee_id: employees[1].id,
        leave_type_id: leaveTypes[0].id, // Annual Leave
        start_date: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        end_date: new Date(today.getTime() + 9 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        days: 3,
        reason: 'পারিবারিক ছুটি',
        status: 'pending'
      },
      {
        employee_id: employees[2].id,
        leave_type_id: leaveTypes[1].id, // Sick Leave
        start_date: new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        end_date: new Date(today.getTime() - 1 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        days: 2,
        reason: 'চিকিৎসার জন্য ছুটি',
        status: 'approved',
        approver_id: employees[0].id
      },
      {
        employee_id: employees[3].id,
        leave_type_id: leaveTypes[0].id, // Annual Leave
        start_date: new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        end_date: new Date(today.getTime() + 18 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        days: 5,
        reason: 'ব্যক্তিগত কাজ',
        status: 'pending'
      }
    ];

    for (const request of leaveRequests) {
      await pool.query(
        `INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason, status, approver_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          request.employee_id,
          request.leave_type_id,
          request.start_date,
          request.end_date,
          request.days,
          request.reason,
          request.status,
          request.approver_id || null
        ]
      );
    }
    console.log(`  ✓ Created ${leaveRequests.length} leave requests`);

    // Create expenses
    console.log("  Creating expenses...");
    const categoriesResult = await pool.query("SELECT id, name FROM expense_categories");
    const categories = categoriesResult.rows;

    const expenses = [
      {
        employee_id: employees[1].id,
        category_id: categories[0].id, // Travel
        title: 'ক্লায়েন্ট মিটিং ভ্রমণ',
        amount: 15000.00,
        expense_date: new Date(today.getTime() - 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'চট্টগ্রামে ক্লায়েন্ট মিটিংয়ের জন্য ভ্রমণ খরচ',
        status: 'approved',
        approver_id: employees[0].id
      },
      {
        employee_id: employees[2].id,
        category_id: categories[1].id, // Equipment
        title: 'নতুন ল্যাপটপ',
        amount: 85000.00,
        expense_date: new Date(today.getTime() - 10 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'মার্কেটিং টিমের জন্য নতুন ল্যাপটপ',
        status: 'pending'
      },
      {
        employee_id: employees[3].id,
        category_id: categories[0].id, // Travel
        title: 'কনফারেন্স রেজিস্ট্রেশন',
        amount: 25000.00,
        expense_date: new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'বিক্রয় কনফারেন্স রেজিস্ট্রেশন ফি',
        status: 'approved',
        approver_id: employees[0].id
      },
      {
        employee_id: employees[4].id,
        category_id: categories[2].id, // Training
        title: 'এইচআর সার্টিফিকেশন কোর্স',
        amount: 20000.00,
        expense_date: new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        description: 'পেশাদার এইচআর সার্টিফিকেশন প্রশিক্ষণ',
        status: 'pending'
      }
    ];

    for (const expense of expenses) {
      await pool.query(
        `INSERT INTO expenses (employee_id, category_id, title, amount, expense_date, description, status, approver_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [
          expense.employee_id,
          expense.category_id,
          expense.title,
          expense.amount,
          expense.expense_date,
          expense.description,
          expense.status,
          expense.approver_id || null
        ]
      );
    }
    console.log(`  ✓ Created ${expenses.length} expenses`);

    console.log("\n✅ Database seeding completed successfully!");
    console.log("\n📝 Sample Login Credentials:");
    console.log("   Email: admin@workforce.com");
    console.log("   Password: password123");
    console.log("\n   Email: rahman.hasan@workforce.com");
    console.log("   Password: password123");
    console.log("\n   Email: fatima.akter@workforce.com");
    console.log("   Password: password123");
    console.log("\n   (All users have the same password: password123)");

  } catch (error) {
    console.error("❌ Error seeding database:", error);
    throw error;
  }
}

// Run seed if called directly
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  seed()
    .then(() => {
      console.log("\n✨ Done!");
      process.exit(0);
    })
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

export { seed };
