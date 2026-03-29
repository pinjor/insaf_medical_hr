import { pool } from "../db/connection.js";
import dotenv from "dotenv";

dotenv.config();

async function verifyEmployees() {
  try {
    console.log("🔍 Verifying employee data in database...\n");

    // Test database connection
    const connectionTest = await pool.query("SELECT NOW()");
    console.log("✅ Database connection successful");
    console.log(`   Current time: ${connectionTest.rows[0].now}\n`);

    // Get total count of employees
    const countResult = await pool.query("SELECT COUNT(*) as count FROM employees");
    const totalCount = parseInt(countResult.rows[0].count);
    console.log(`📊 Total employees in database: ${totalCount}\n`);

    if (totalCount === 0) {
      console.log("⚠️  No employees found in database.");
      console.log("   This could mean:");
      console.log("   - No employees have been created yet");
      console.log("   - Database needs to be seeded");
      console.log("   - There's an issue with employee creation\n");
      
      // Check if users table has data
      const userCount = await pool.query("SELECT COUNT(*) as count FROM users");
      console.log(`📊 Total users in database: ${userCount.rows[0].count}`);
      
      return;
    }

    // Get all employees with their related user data
    const employeesResult = await pool.query(`
      SELECT 
        e.id,
        e.employee_id,
        e.full_name,
        e.email,
        e.phone,
        e.department,
        e.designation,
        e.location,
        e.status,
        e.join_date,
        e.avatar,
        e.user_id,
        u.email as user_email,
        u.role as user_role,
        e.created_at,
        e.updated_at
      FROM employees e
      LEFT JOIN users u ON e.user_id = u.id
      ORDER BY e.created_at DESC
    `);

    console.log("📋 Employee Details:\n");
    console.log("=".repeat(100));

    employeesResult.rows.forEach((emp, index) => {
      console.log(`\n${index + 1}. Employee ID: ${emp.employee_id}`);
      console.log(`   Name: ${emp.full_name}`);
      console.log(`   Email: ${emp.email}`);
      console.log(`   Phone: ${emp.phone || "N/A"}`);
      console.log(`   Department: ${emp.department || "N/A"}`);
      console.log(`   Designation: ${emp.designation || "N/A"}`);
      console.log(`   Location: ${emp.location || "N/A"}`);
      console.log(`   Status: ${emp.status}`);
      console.log(`   Join Date: ${emp.join_date}`);
      console.log(`   Avatar: ${emp.avatar || "N/A"}`);
      console.log(`   User ID: ${emp.user_id}`);
      console.log(`   User Email: ${emp.user_email || "N/A"}`);
      console.log(`   User Role: ${emp.user_role || "N/A"}`);
      console.log(`   Created At: ${emp.created_at}`);
      console.log(`   Updated At: ${emp.updated_at}`);
      console.log("-".repeat(100));
    });

    // Check for data integrity issues
    console.log("\n🔍 Checking for data integrity issues...\n");

    // Check for employees without user_id
    const noUserIdResult = await pool.query(
      "SELECT COUNT(*) as count FROM employees WHERE user_id IS NULL"
    );
    const noUserIdCount = parseInt(noUserIdResult.rows[0].count);
    if (noUserIdCount > 0) {
      console.log(`⚠️  Found ${noUserIdCount} employee(s) without user_id`);
    } else {
      console.log("✅ All employees have user_id");
    }

    // Check for employees with invalid user_id
    const invalidUserIdResult = await pool.query(`
      SELECT COUNT(*) as count 
      FROM employees e
      LEFT JOIN users u ON e.user_id = u.id
      WHERE e.user_id IS NOT NULL AND u.id IS NULL
    `);
    const invalidUserIdCount = parseInt(invalidUserIdResult.rows[0].count);
    if (invalidUserIdCount > 0) {
      console.log(`⚠️  Found ${invalidUserIdCount} employee(s) with invalid user_id (user doesn't exist)`);
    } else {
      console.log("✅ All employee user_id references are valid");
    }

    // Check for duplicate employee_ids
    const duplicateResult = await pool.query(`
      SELECT employee_id, COUNT(*) as count
      FROM employees
      GROUP BY employee_id
      HAVING COUNT(*) > 1
    `);
    if (duplicateResult.rows.length > 0) {
      console.log(`⚠️  Found duplicate employee_ids:`);
      duplicateResult.rows.forEach((row) => {
        console.log(`   - ${row.employee_id}: ${row.count} occurrences`);
      });
    } else {
      console.log("✅ No duplicate employee_ids found");
    }

    // Check for duplicate emails
    const duplicateEmailResult = await pool.query(`
      SELECT email, COUNT(*) as count
      FROM employees
      GROUP BY email
      HAVING COUNT(*) > 1
    `);
    if (duplicateEmailResult.rows.length > 0) {
      console.log(`⚠️  Found duplicate emails:`);
      duplicateEmailResult.rows.forEach((row) => {
        console.log(`   - ${row.email}: ${row.count} occurrences`);
      });
    } else {
      console.log("✅ No duplicate emails found");
    }

    // Check for missing required fields
    const missingFieldsResult = await pool.query(`
      SELECT 
        COUNT(*) FILTER (WHERE full_name IS NULL OR full_name = '') as missing_name,
        COUNT(*) FILTER (WHERE email IS NULL OR email = '') as missing_email,
        COUNT(*) FILTER (WHERE employee_id IS NULL OR employee_id = '') as missing_employee_id
      FROM employees
    `);
    const missingFields = missingFieldsResult.rows[0];
    if (
      parseInt(missingFields.missing_name) > 0 ||
      parseInt(missingFields.missing_email) > 0 ||
      parseInt(missingFields.missing_employee_id) > 0
    ) {
      console.log(`⚠️  Found employees with missing required fields:`);
      if (parseInt(missingFields.missing_name) > 0) {
        console.log(`   - Missing full_name: ${missingFields.missing_name}`);
      }
      if (parseInt(missingFields.missing_email) > 0) {
        console.log(`   - Missing email: ${missingFields.missing_email}`);
      }
      if (parseInt(missingFields.missing_employee_id) > 0) {
        console.log(`   - Missing employee_id: ${missingFields.missing_employee_id}`);
      }
    } else {
      console.log("✅ All required fields are present");
    }

    // Summary
    console.log("\n" + "=".repeat(100));
    console.log("✅ Verification complete!");
    console.log(`   Total employees: ${totalCount}`);
    console.log("=".repeat(100) + "\n");

  } catch (error: any) {
    console.error("❌ Error verifying employees:", error.message);
    console.error("\nStack trace:", error.stack);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the verification
verifyEmployees();
